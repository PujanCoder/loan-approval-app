# 🧠 LoanIQ — AI Loan Approval Predictor

> A professional full-stack ML web application that predicts loan approval using a trained **Random Forest** model — built with **Flask**, glassmorphism UI, dark/light mode, confidence scoring, and prediction history.

![Python](https://img.shields.io/badge/Python-3.11-blue?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.0-lightgrey?logo=flask)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1.5-orange?logo=scikitlearn&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

---

## ✨ Features at a Glance

| Feature | Details |
|---|---|
| 🤖 AI Prediction | RandomForestClassifier via scikit-learn |
| 📊 Confidence Score | Real probability from `predict_proba()` |
| ⚡ Real-time | Sub-second prediction via Flask JSON API |
| 🎨 UI | Glassmorphism cards, gradient background, animated orbs |
| 🌗 Dark / Light Mode | Toggle with localStorage persistence |
| 📱 Responsive | Mobile-first, works on all screen sizes |
| 📈 Feature Chart | Chart.js bar chart of feature importances |
| 🕓 Prediction History | localStorage table — no database needed |
| ✅ Validation | Client-side + server-side with helpful error messages |
| 🚀 Deployment-ready | Render, Railway, GitHub Pages (frontend) |

---

## 📁 Project Structure

```
loan_approval_app/
│
├── app.py                  ← Flask backend (routes + prediction logic)
├── model.pkl               ← Trained RandomForestClassifier
├── requirements.txt        ← Python dependencies
├── runtime.txt             ← Python version for Render / Railway
├── Procfile                ← Gunicorn start command
├── README.md               ← You are here
│
├── templates/
│   └── index.html          ← Single-page HTML (Jinja2 template)
│
└── static/
    ├── style.css           ← Full design system (dark + light)
    └── script.js           ← All frontend logic
```

---

## 🤖 ML Model Details

| Property | Value |
|---|---|
| Algorithm | Random Forest Classifier |
| Library | scikit-learn |
| Input Features | `income`, `credit_score`, `loan_amount`, `years_employed` |
| Output | `0` = Rejected · `1` = Approved |
| #1 Feature | Credit Score — **67.5%** importance |

### Feature Importance
```
Credit Score     ████████████████████  67.5 %
Income           █████                 16.7 %
Loan Amount      ███                   10.0 %
Years Employed   ██                     5.8 %
```

---

## 🛠️ Local Setup

### 1 — Clone the repo
```bash
git clone https://github.com/YOUR_USERNAME/loan_approval_app.git
cd loan_approval_app
```

### 2 — Create a virtual environment
```bash
# macOS / Linux
python3 -m venv venv && source venv/bin/activate

# Windows
python -m venv venv && venv\Scripts\activate
```

### 3 — Install dependencies
```bash
pip install -r requirements.txt
```

### 4 — Confirm model.pkl is present
```
loan_approval_app/
└── model.pkl   ← must be here
```

### 5 — Run the app
```bash
python app.py
# → http://localhost:5000
```

Optional environment variables:
```bash
FLASK_DEBUG=true   # enable hot-reload
PORT=8080          # change port
```

---

## 📤 Upload to GitHub

```bash
git init
git add .
git commit -m "Initial commit — LoanIQ ML web app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/loan_approval_app.git
git push -u origin main
```

> **Note:** `model.pkl` is ~880 KB — well within GitHub's 100 MB limit, so no Git LFS needed.

---

## 🌐 Deploy on Render (Free tier)

1. Push code to GitHub (above).
2. Go to [render.com](https://render.com) → **New → Web Service**.
3. Connect your GitHub repo.
4. Set:
   - **Build command:** `pip install -r requirements.txt`
   - **Start command:** `gunicorn app:app --bind 0.0.0.0:$PORT`
   - **Environment:** Python 3
5. Click **Deploy** — done.  
   Your app lives at `https://your-service-name.onrender.com`.

---

## 🚂 Deploy on Railway

1. Go to [railway.app](https://railway.app) → **New Project → Deploy from GitHub repo**.
2. Select your repo — Railway auto-detects the `Procfile`.
3. Click **Deploy**.

---

## 🔌 REST API Reference

### `POST /predict`

**Request JSON:**
```json
{
  "income":         60000,
  "credit_score":   720,
  "loan_amount":    150000,
  "years_employed": 5
}
```

**Success response `200`:**
```json
{
  "approved":           true,
  "prediction_label":   "Approved",
  "confidence":         91.0,
  "risk_message":       "Excellent profile. High credit score…",
  "feature_importance": {
    "Credit Score":    67.5,
    "Income":          16.7,
    "Loan Amount":     10.0,
    "Years Employed":   5.8
  },
  "input_summary": {
    "Income":         "$60,000",
    "Credit Score":   720,
    "Loan Amount":    "$150,000",
    "Years Employed": 5.0
  }
}
```

**Validation error `422`:**
```json
{
  "error": "Validation failed.",
  "details": { "credit_score": "Credit Score must be between 300 and 850." }
}
```

### `GET /health`
```json
{ "status": "ok", "model_loaded": true, "model_type": "RandomForestClassifier" }
```

---

## ⚠️ Disclaimer

This application is for **educational and demonstration purposes only** and does not constitute financial advice.  
Real lending decisions involve many additional factors and regulatory requirements.

---

## 📄 License

MIT © 2024 — Free to use, modify, and distribute.
