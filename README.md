# RetinaAI — Ophthalmology Screening & Retinal Image Analysis Platform

RetinaAI is an educational and research ophthalmology screening web application built with **React**, **Vite**, **Tailwind CSS**, **Recharts**, **FastAPI**, **PyTorch**, and **SQLite**. It connects directly to the trained ResNet-50 diabetic retinopathy classifier (`resnet50_dr_final.pth`) trained on the **APTOS 2019 Blindness Detection** dataset.

> **Important Notice:** RetinaAI is intended strictly for educational, research, and technical demonstration use. It has **not** undergone clinical validation or regulatory clearance and must not be used for primary diagnosis or patient care decisions.

---

## Project Structure

```text
RetinaAI/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py          # Environment-driven configuration & upload rules
│   │   ├── database.py        # SQLite persistence & real aggregation queries
│   │   ├── main.py            # FastAPI endpoints & CORS/security setup
│   │   ├── model_service.py   # ResNet-50 loader, exact preprocessing & inference
│   │   └── schemas.py         # Pydantic API response schemas
│   ├── models/
│   │   └── resnet50_dr_final.pth  # Protected server-side model checkpoint
│   ├── data/                  # Runtime SQLite DB & sanitized JPEG thumbnails
│   ├── tests/
│   │   └── test_api.py        # Automated FastAPI + PyTorch + SQLite tests
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.js      # Axios client & API wrappers
│   │   ├── components/        # Sidebar, TopHeader, ProbabilityChart, Modals
│   │   ├── context/           # Persisted display preferences
│   │   └── pages/             # Overview, New Screening, History, Analytics, Model Info, Settings
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
└── README.md
```

---

## Model & Preprocessing Specification

The backend reads model hyperparameters and class ordering directly from `resnet50_dr_final.pth`:

- **Architecture:** `torchvision.models.resnet50` with `Linear(2048, 5)` classifier head
- **Classes (Index 0–4):** `No DR`, `Mild`, `Moderate`, `Severe`, `Proliferative DR`
- **Input Resolution:** `224 × 224` RGB
- **Preprocessing:**
  1. EXIF orientation normalization and conversion to 3-channel RGB
  2. Resize to `224 × 224`
  3. Scale pixel values to `[0.0, 1.0]`
  4. Channel normalization with ImageNet mean `[0.485, 0.456, 0.406]` and std `[0.229, 0.224, 0.225]`
- **Checkpoint Metrics:** Test accuracy (`78.36%`) and test Quadratic Weighted Kappa (`0.8481`) are loaded from the checkpoint artifact. Validation split metrics and per-class precision/recall curves are not bundled in the checkpoint and are never fabricated.

---

## Setup & Local Development

### 1. Backend (FastAPI + PyTorch)

Ensure Python 3.10+ and the dependencies in `backend/requirements.txt` are installed, and verify `backend/models/resnet50_dr_final.pth` is present.

```powershell
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Verify the backend health endpoint:
```text
GET http://127.0.0.1:8000/api/health
```

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests to `http://127.0.0.1:8000` automatically during development.

---

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Backend, database, and ResNet-50 readiness |
| `GET` | `/api/model-info` | Architecture, preprocessing, and checkpoint metrics |
| `POST` | `/api/screenings/analyze` | Validate upload, run ResNet-50 inference, save SQLite record |
| `GET` | `/api/screenings` | Search & filter stored screenings (`search`, `grade`, `date_from`, `date_to`) |
| `GET` | `/api/screenings/{id}` | Retrieve single screening record |
| `GET` | `/api/screenings/{id}/image` | Serve sanitized preview thumbnail |
| `GET` | `/api/screenings/export` | Export screening registry as `csv` or `json` |
| `DELETE` | `/api/screenings/{id}` | Delete a single screening record and thumbnail |
| `DELETE` | `/api/screenings` | Clear all stored screening records |
| `GET` | `/api/overview` | Real counts, grade distribution, and recent activity |
| `GET` | `/api/analytics` | Volume trends, class frequencies, and checkpoint metrics |

---

## Production & Security Notes

1. **Model Protection:** Keep `backend/models/*.pth` outside any static file server or public web root.
2. **No Patient PII:** The SQLite schema intentionally excludes patient names, MRNs, birthdates, and identifiers. Uploaded thumbnails strip EXIF metadata before saving.
3. **Production Build:**
   ```powershell
   cd frontend
   npm run build
   ```
   Serve `frontend/dist/` behind a reverse proxy (e.g., Nginx or Caddy) that routes `/api/` to the FastAPI Uvicorn/Gunicorn service and restricts `RETINAAI_CORS_ORIGINS` to your production origin.
4. **Running Automated Backend Tests:**
   ```powershell
   python -m pytest backend/tests/test_api.py -v
   ```
