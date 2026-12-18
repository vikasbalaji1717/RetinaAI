"""ResNet-50 diabetic retinopathy inference service."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
import time
from typing import Any

from PIL import Image, ImageOps, UnidentifiedImageError
import torch
import torch.nn as nn
from torchvision import models, transforms

from .config import ALLOWED_PIL_FORMATS


DEFAULT_CLASS_NAMES = [
    "No DR",
    "Mild",
    "Moderate",
    "Severe",
    "Proliferative DR",
]

GRADE_DESCRIPTIONS = {
    0: "No visible diabetic retinopathy lesions detected in the retinal fundus field.",
    1: "Microaneurysms only; early signs associated with mild non-proliferative changes.",
    2: "More than just microaneurysms, but less than severe non-proliferative diabetic retinopathy.",
    3: "Extensive intraretinal hemorrhages, venous beading, or intraretinal microvascular abnormalities.",
    4: "Neovascularization and/or vitreous or preretinal hemorrhage indicating proliferative disease.",
}


class RetinalModelService:
    """Manages loading and inference for the trained ResNet-50 DR checkpoint."""

    def __init__(self, model_path: Path) -> None:
        self.model_path = model_path
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model: nn.Module | None = None
        self.loaded = False
        self.load_error: str | None = None

        self.class_names: list[str] = list(DEFAULT_CLASS_NAMES)
        self.input_size: int = 224
        self.normalization_mean: list[float] = [0.485, 0.456, 0.406]
        self.normalization_std: list[float] = [0.229, 0.224, 0.225]
        self.test_accuracy: float | None = None
        self.quadratic_weighted_kappa: float | None = None
        self.transform: transforms.Compose | None = None

    def load(self) -> None:
        """Load the checkpoint weights and exact preprocessing configuration."""
        if not self.model_path.exists():
            self.loaded = False
            self.load_error = f"Model checkpoint file not found at {self.model_path.name}."
            return

        try:
            checkpoint: dict[str, Any] = torch.load(
                self.model_path,
                map_location=self.device,
                weights_only=False,
            )

            self.class_names = list(checkpoint.get("class_names", DEFAULT_CLASS_NAMES))
            self.input_size = int(checkpoint.get("input_size", 224))
            self.normalization_mean = [
                float(v) for v in checkpoint.get("normalization_mean", [0.485, 0.456, 0.406])
            ]
            self.normalization_std = [
                float(v) for v in checkpoint.get("normalization_std", [0.229, 0.224, 0.225])
            ]

            raw_acc = checkpoint.get("test_accuracy")
            raw_qwk = checkpoint.get("quadratic_weighted_kappa")
            self.test_accuracy = float(raw_acc) if raw_acc is not None else None
            self.quadratic_weighted_kappa = float(raw_qwk) if raw_qwk is not None else None

            num_classes = len(self.class_names)
            model = models.resnet50(weights=None)
            model.fc = nn.Linear(model.fc.in_features, num_classes)

            state_dict = checkpoint.get("model_state_dict") or checkpoint.get("state_dict")
            if state_dict is None:
                raise ValueError("Checkpoint is missing 'model_state_dict'.")

            model.load_state_dict(state_dict, strict=True)
            model.to(self.device)
            model.eval()

            self.transform = transforms.Compose([
                transforms.Resize((self.input_size, self.input_size)),
                transforms.ToTensor(),
                transforms.Normalize(
                    mean=self.normalization_mean,
                    std=self.normalization_std,
                ),
            ])
            self.model = model
            self.loaded = True
            self.load_error = None
        except Exception as exc:  # pragma: no cover - defensive load guard
            self.model = None
            self.loaded = False
            self.load_error = f"Failed to load ResNet-50 checkpoint: {exc}"

    def validate_and_decode_image(self, image_bytes: bytes) -> tuple[Image.Image, int, int, str]:
        """Validate image integrity and return transposed RGB image with metadata."""
        try:
            with Image.open(BytesIO(image_bytes)) as probe:
                image_format = (probe.format or "").upper()
                probe.verify()
        except (UnidentifiedImageError, OSError, ValueError) as exc:
            raise ValueError("Uploaded file is not a valid or readable image.") from exc

        if image_format not in ALLOWED_PIL_FORMATS:
            raise ValueError(
                f"Unsupported image format '{image_format or 'unknown'}'. "
                "Supported formats: PNG, JPEG, WEBP."
            )

        with Image.open(BytesIO(image_bytes)) as img:
            transposed = ImageOps.exif_transpose(img)
            rgb_image = transposed.convert("RGB")
            width, height = rgb_image.size

        if width < 32 or height < 32:
            raise ValueError("Image resolution is too small (minimum 32x32 pixels required).")

        return rgb_image, width, height, image_format

    def predict(self, rgb_image: Image.Image) -> dict[str, Any]:
        """Run forward pass on RGB image and return class probabilities."""
        if not self.loaded or self.model is None or self.transform is None:
            raise RuntimeError(self.load_error or "Model is not loaded.")

        start = time.perf_counter()
        tensor = self.transform(rgb_image).unsqueeze(0).to(self.device)

        with torch.inference_mode():
            logits = self.model(tensor)
            probs = torch.softmax(logits, dim=1).squeeze(0).cpu().tolist()

        elapsed_ms = (time.perf_counter() - start) * 1000.0
        predicted_grade = int(max(range(len(probs)), key=lambda idx: probs[idx]))
        confidence = float(probs[predicted_grade])

        probability_items = [
            {
                "grade": idx,
                "label": self.class_names[idx],
                "probability": float(probs[idx]),
            }
            for idx in range(len(self.class_names))
        ]

        return {
            "predicted_grade": predicted_grade,
            "grade_name": self.class_names[predicted_grade],
            "confidence": confidence,
            "probabilities": probability_items,
            "inference_time_ms": round(elapsed_ms, 2),
        }

    def save_sanitized_thumbnail(self, rgb_image: Image.Image, target_path: Path) -> bool:
        """Persist a metadata-stripped RGB JPEG preview thumbnail for screening history."""
        try:
            target_path.parent.mkdir(parents=True, exist_ok=True)
            thumb = rgb_image.copy()
            thumb.thumbnail((512, 512), Image.Resampling.LANCZOS)
            thumb.save(target_path, format="JPEG", quality=88, optimize=True)
            return True
        except OSError:
            return False

    def get_model_info(self) -> dict[str, Any]:
        """Return transparent architecture, preprocessing, and checkpoint metrics."""
        return {
            "model_loaded": self.loaded,
            "architecture": "ResNet-50 (5-class Diabetic Retinopathy Classifier)",
            "backbone": "torchvision.models.resnet50",
            "classifier_head": f"Linear(in_features=2048, out_features={len(self.class_names)})",
            "dataset": "APTOS 2019 Blindness Detection",
            "num_classes": len(self.class_names),
            "class_names": list(self.class_names),
            "grade_definitions": [
                {
                    "grade": idx,
                    "name": name,
                    "description": GRADE_DESCRIPTIONS.get(idx, ""),
                }
                for idx, name in enumerate(self.class_names)
            ],
            "input_resolution": f"{self.input_size} x {self.input_size} RGB",
            "input_size": self.input_size,
            "preprocessing_steps": [
                "EXIF orientation normalization and conversion to 3-channel RGB",
                f"Bilinear resize to {self.input_size} x {self.input_size} pixels",
                "Pixel scaling to floating-point tensor in [0.0, 1.0]",
                (
                    f"Channel standardization using ImageNet mean {self.normalization_mean} "
                    f"and std {self.normalization_std}"
                ),
            ],
            "normalization_mean": list(self.normalization_mean),
            "normalization_std": list(self.normalization_std),
            "device": str(self.device),
            "test_metrics": {
                "test_accuracy": self.test_accuracy,
                "quadratic_weighted_kappa": self.quadratic_weighted_kappa,
            },
            "validation_metrics": {
                "validation_accuracy": None,
                "validation_loss": None,
            },
            "validation_metrics_note": (
                "Held-out test accuracy and quadratic weighted kappa are read directly from the "
                "trained checkpoint file. Separate validation split metrics and per-class precision/recall "
                "curves were not bundled in this checkpoint artifact."
            ),
            "clinical_validated": False,
            "intended_use_notice": (
                "For educational, research, and technical demonstration purposes only. "
                "This model has not undergone clinical validation or regulatory clearance and "
                "must not be used for primary diagnosis or treatment decisions."
            ),
            "load_error": self.load_error,
        }
