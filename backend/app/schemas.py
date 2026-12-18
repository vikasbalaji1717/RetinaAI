"""Pydantic schemas for RetinaAI API responses."""

from pydantic import BaseModel, Field


class ProbabilityItem(BaseModel):
    grade: int
    label: str
    probability: float = Field(..., ge=0.0, le=1.0)


class ScreeningResponse(BaseModel):
    id: str
    filename: str
    predicted_grade: int
    grade_name: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    probabilities: list[ProbabilityItem]
    image_width: int
    image_height: int
    image_format: str
    file_size_bytes: int
    inference_time_ms: float
    created_at: str
    has_thumbnail: bool


class ScreeningListResponse(BaseModel):
    items: list[ScreeningResponse]
    total: int
    limit: int
    offset: int


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    device: str
    database_connected: bool
    timestamp: str
    error: str | None = None


class GradeCountItem(BaseModel):
    grade: int
    label: str
    count: int
    percentage: float
    avg_confidence: float | None = None


class DailyTrendItem(BaseModel):
    date: str
    count: int


class ModelStatusSummary(BaseModel):
    loaded: bool
    architecture: str
    device: str
    input_size: int
    num_classes: int


class OverviewResponse(BaseModel):
    total_screenings: int
    grade_counts: list[GradeCountItem]
    recent_screenings: list[ScreeningResponse]
    model_status: ModelStatusSummary
    last_screening_at: str | None = None


class CheckpointMetrics(BaseModel):
    test_accuracy: float | None = None
    quadratic_weighted_kappa: float | None = None
    validation_accuracy: float | None = None
    validation_loss: float | None = None
    per_class_metrics_available: bool = False
    notes: str


class AnalyticsResponse(BaseModel):
    total_screenings: int
    grade_distribution: list[GradeCountItem]
    daily_volume: list[DailyTrendItem]
    average_confidence: float | None = None
    average_inference_ms: float | None = None
    checkpoint_metrics: CheckpointMetrics


class GradeDefinition(BaseModel):
    grade: int
    name: str
    description: str


class ModelInfoResponse(BaseModel):
    model_loaded: bool
    architecture: str
    backbone: str
    classifier_head: str
    dataset: str
    num_classes: int
    class_names: list[str]
    grade_definitions: list[GradeDefinition]
    input_resolution: str
    input_size: int
    preprocessing_steps: list[str]
    normalization_mean: list[float]
    normalization_std: list[float]
    device: str
    test_metrics: dict[str, float | None]
    validation_metrics: dict[str, float | None]
    validation_metrics_note: str
    clinical_validated: bool
    intended_use_notice: str
    load_error: str | None = None


class DeleteResponse(BaseModel):
    deleted: bool
    id: str | None = None
    deleted_count: int | None = None
