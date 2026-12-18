"""FastAPI application entrypoint for RetinaAI."""

from __future__ import annotations

from contextlib import asynccontextmanager
import csv
from datetime import datetime, timezone
from io import StringIO
import json
from pathlib import Path
import re
import uuid

from fastapi import FastAPI, File, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response

from .config import ALLOWED_EXTENSIONS, settings
from .database import ScreeningDatabase
from .model_service import RetinalModelService
from .schemas import (
    AnalyticsResponse,
    DeleteResponse,
    HealthResponse,
    ModelInfoResponse,
    OverviewResponse,
    ScreeningListResponse,
    ScreeningResponse,
)


SCREENING_ID_PATTERN = re.compile(r"^SCR-[A-F0-9]{8}$")

db = ScreeningDatabase(settings.resolved_db_path)
model_service = RetinalModelService(settings.resolved_model_path)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _sanitize_filename(raw_name: str | None) -> str:
    if not raw_name:
        return "retinal_image.png"
    base = Path(raw_name).name.strip()
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", base)
    return cleaned[:160] or "retinal_image.png"


def _validate_screening_id(screening_id: str) -> str:
    if not SCREENING_ID_PATTERN.match(screening_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid screening ID format.",
        )
    return screening_id


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init_db()
    settings.resolved_thumbnails_dir.mkdir(parents=True, exist_ok=True)
    model_service.load()
    yield


app = FastAPI(
    title="RetinaAI Ophthalmology Screening API",
    description="AI-assisted diabetic retinopathy image screening and research platform.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


@app.get("/api/health", response_model=HealthResponse)
def get_health() -> HealthResponse:
    db_ok = db.check_health()
    overall_ok = db_ok and model_service.loaded
    return HealthResponse(
        status="healthy" if overall_ok else "degraded",
        model_loaded=model_service.loaded,
        device=str(model_service.device),
        database_connected=db_ok,
        timestamp=_utc_now_iso(),
        error=model_service.load_error if not model_service.loaded else None,
    )


@app.get("/api/model-info", response_model=ModelInfoResponse)
def get_model_info() -> ModelInfoResponse:
    return ModelInfoResponse(**model_service.get_model_info())


@app.post(
    "/api/screenings/analyze",
    response_model=ScreeningResponse,
    status_code=status.HTTP_201_CREATED,
)
async def analyze_retinal_image(file: UploadFile = File(...)) -> ScreeningResponse:
    if not model_service.loaded:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=model_service.load_error or "ResNet-50 model is currently unavailable.",
        )

    safe_filename = _sanitize_filename(file.filename)
    ext = Path(safe_filename).suffix.lower()
    if ext and ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported file extension '{ext}'. "
                "Please upload a PNG, JPG/JPEG, or WEBP retinal fundus image."
            ),
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_mb} MB.",
        )

    try:
        rgb_image, width, height, image_format = model_service.validate_and_decode_image(
            raw_bytes
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    prediction = model_service.predict(rgb_image)
    screening_id = f"SCR-{uuid.uuid4().hex[:8].upper()}"
    thumb_path = settings.resolved_thumbnails_dir / f"{screening_id}.jpg"
    has_thumbnail = model_service.save_sanitized_thumbnail(rgb_image, thumb_path)

    record = {
        "id": screening_id,
        "filename": safe_filename,
        "predicted_grade": prediction["predicted_grade"],
        "grade_name": prediction["grade_name"],
        "confidence": prediction["confidence"],
        "probabilities": prediction["probabilities"],
        "image_width": width,
        "image_height": height,
        "image_format": image_format,
        "file_size_bytes": len(raw_bytes),
        "inference_time_ms": prediction["inference_time_ms"],
        "has_thumbnail": has_thumbnail,
        "created_at": _utc_now_iso(),
    }

    db.insert_screening(record)
    return ScreeningResponse(**record)


@app.get("/api/screenings", response_model=ScreeningListResponse)
def list_screenings(
    search: str | None = Query(default=None, max_length=120),
    grade: int | None = Query(default=None, ge=0, le=4),
    date_from: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    date_to: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$"),
    limit: int = Query(default=25, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
) -> ScreeningListResponse:
    items, total = db.list_screenings(
        search=search,
        grade=grade,
        date_from=date_from,
        date_to=date_to,
        limit=limit,
        offset=offset,
    )
    return ScreeningListResponse(
        items=[ScreeningResponse(**item) for item in items],
        total=total,
        limit=limit,
        offset=offset,
    )


@app.get("/api/screenings/export")
def export_screenings(
    format: str = Query(default="csv", pattern="^(csv|json)$"),
) -> Response:
    records = db.get_all_for_export()
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")

    if format == "json":
        payload = json.dumps(records, indent=2)
        return Response(
            content=payload,
            media_type="application/json",
            headers={
                "Content-Disposition": f'attachment; filename="retinaai_screenings_{timestamp}.json"'
            },
        )

    output = StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "screening_id",
            "filename",
            "predicted_grade",
            "grade_name",
            "confidence",
            "prob_no_dr",
            "prob_mild",
            "prob_moderate",
            "prob_severe",
            "prob_proliferative_dr",
            "image_width",
            "image_height",
            "image_format",
            "file_size_bytes",
            "inference_time_ms",
            "created_at",
        ]
    )
    for rec in records:
        probs = [p["probability"] for p in rec["probabilities"]]
        while len(probs) < 5:
            probs.append(0.0)
        writer.writerow(
            [
                rec["id"],
                rec["filename"],
                rec["predicted_grade"],
                rec["grade_name"],
                round(rec["confidence"], 6),
                round(probs[0], 6),
                round(probs[1], 6),
                round(probs[2], 6),
                round(probs[3], 6),
                round(probs[4], 6),
                rec["image_width"],
                rec["image_height"],
                rec["image_format"],
                rec["file_size_bytes"],
                rec["inference_time_ms"],
                rec["created_at"],
            ]
        )

    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="retinaai_screenings_{timestamp}.csv"'
        },
    )


@app.get("/api/screenings/{screening_id}", response_model=ScreeningResponse)
def get_screening_detail(screening_id: str) -> ScreeningResponse:
    valid_id = _validate_screening_id(screening_id)
    record = db.get_screening(valid_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screening record not found.",
        )
    return ScreeningResponse(**record)


@app.get("/api/screenings/{screening_id}/image")
def get_screening_thumbnail(screening_id: str) -> FileResponse:
    valid_id = _validate_screening_id(screening_id)
    record = db.get_screening(valid_id)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screening record not found.",
        )

    thumb_path = (settings.resolved_thumbnails_dir / f"{valid_id}.jpg").resolve()
    if thumb_path.parent != settings.resolved_thumbnails_dir.resolve() or not thumb_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image preview is not available for this screening.",
        )

    return FileResponse(
        path=thumb_path,
        media_type="image/jpeg",
        headers={"Cache-Control": "private, max-age=3600"},
    )


@app.delete("/api/screenings/{screening_id}", response_model=DeleteResponse)
def delete_screening(screening_id: str) -> DeleteResponse:
    valid_id = _validate_screening_id(screening_id)
    deleted = db.delete_screening(valid_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Screening record not found.",
        )

    thumb_path = settings.resolved_thumbnails_dir / f"{valid_id}.jpg"
    if thumb_path.exists():
        thumb_path.unlink(missing_ok=True)

    return DeleteResponse(deleted=True, id=valid_id, deleted_count=1)


@app.delete("/api/screenings", response_model=DeleteResponse)
def clear_all_screenings() -> DeleteResponse:
    count = db.clear_screenings()
    thumbs_dir = settings.resolved_thumbnails_dir
    if thumbs_dir.exists():
        for thumb_file in thumbs_dir.glob("SCR-*.jpg"):
            thumb_file.unlink(missing_ok=True)
    return DeleteResponse(deleted=True, deleted_count=count)


@app.get("/api/overview", response_model=OverviewResponse)
def get_overview() -> OverviewResponse:
    total, grade_counts, latest = db.get_grade_summary(model_service.class_names)
    recent, _ = db.list_screenings(limit=5, offset=0)
    return OverviewResponse(
        total_screenings=total,
        grade_counts=grade_counts,
        recent_screenings=[ScreeningResponse(**item) for item in recent],
        model_status={
            "loaded": model_service.loaded,
            "architecture": "ResNet-50",
            "device": str(model_service.device),
            "input_size": model_service.input_size,
            "num_classes": len(model_service.class_names),
        },
        last_screening_at=latest,
    )


@app.get("/api/analytics", response_model=AnalyticsResponse)
def get_analytics() -> AnalyticsResponse:
    total, grade_distribution, _ = db.get_grade_summary(model_service.class_names)
    daily_volume = db.get_daily_volume()
    avg_conf, avg_ms = db.get_aggregate_averages()
    return AnalyticsResponse(
        total_screenings=total,
        grade_distribution=grade_distribution,
        daily_volume=daily_volume,
        average_confidence=avg_conf,
        average_inference_ms=avg_ms,
        checkpoint_metrics={
            "test_accuracy": model_service.test_accuracy,
            "quadratic_weighted_kappa": model_service.quadratic_weighted_kappa,
            "validation_accuracy": None,
            "validation_loss": None,
            "per_class_metrics_available": False,
            "notes": (
                "Checkpoint stores overall test accuracy and quadratic weighted kappa. "
                "Per-class test precision/recall/F1 and validation metrics were not saved in the checkpoint."
            ),
        },
    )
