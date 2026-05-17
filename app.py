# =============================================================
#  LoanIQ — Loan Approval Prediction  |  Flask Backend
#  Model : RandomForestClassifier (scikit-learn)
#  Features (in training order):
#      income | credit_score | loan_amount | years_employed
# =============================================================

import os
import pickle
import warnings
import pandas as pd
from flask import Flask, request, jsonify, render_template

warnings.filterwarnings("ignore")   # suppress sklearn version warnings

# ── App factory ──────────────────────────────────────────────
app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "loaniq-secret-key-2024")

# ── Load model once at startup ───────────────────────────────
MODEL_PATH = os.path.join(os.path.dirname(__file__), "model.pkl")

def load_model():
    """Load the trained pickle model from disk; return None on failure."""
    try:
        with open(MODEL_PATH, "rb") as f:
            m = pickle.load(f)
        print(f"✅  Model loaded  →  {type(m).__name__}")
        return m
    except FileNotFoundError:
        print("❌  model.pkl not found — place it in the project root.")
    except Exception as exc:
        print(f"❌  Model load error: {exc}")
    return None

MODEL = load_model()

# Feature names must match the order used during training
FEATURE_ORDER = ["income", "credit_score", "loan_amount", "years_employed"]

# Pre-computed importances from model.feature_importances_
FEATURE_IMPORTANCE = {
    "Credit Score":   round(0.67483015 * 100, 1),   # 67.5 %
    "Income":         round(0.16722874 * 100, 1),   # 16.7 %
    "Loan Amount":    round(0.10037345 * 100, 1),   # 10.0 %
    "Years Employed": round(0.05756767 * 100, 1),   #  5.8 %
}

# ── Per-field validation rules: (label, min, max) ────────────
FIELD_RULES = {
    "income":         ("Annual Income ($)",   1_000,    10_000_000),
    "credit_score":   ("Credit Score",          300,           850),
    "loan_amount":    ("Loan Amount ($)",      1_000,     5_000_000),
    "years_employed": ("Years Employed",           0,            50),
}

# ── Risk-analysis helper ─────────────────────────────────────
def build_risk_message(approved: bool, confidence: float, feat: dict) -> str:
    """Return a human-readable risk comment tailored to the applicant."""
    cs  = feat["credit_score"]
    inc = feat["income"]
    la  = feat["loan_amount"]
    ye  = feat["years_employed"]

    if approved:
        if confidence >= 85:
            return ("Excellent profile. High credit score, solid income, and "
                    "stable employment history make this a low-risk application.")
        elif confidence >= 65:
            return ("Good profile. Credit and income metrics meet standard "
                    "lending criteria with an acceptable loan-to-income ratio.")
        else:
            return ("Borderline approval. Some risk factors exist — consider "
                    "reviewing the loan-to-income ratio and income stability.")
    else:
        if cs < 600:
            return ("Primary concern: low credit score. Lenders typically require "
                    "650+ for standard loans. Focus on credit-building first.")
        elif la > inc * 5:
            return ("Loan amount is high relative to income. Reducing the requested "
                    "amount or growing income would improve approval chances.")
        elif ye < 2:
            return ("Limited employment history. Lenders prefer 2+ years of "
                    "continuous employment for loans of this size.")
        else:
            return ("Multiple risk factors detected. Improving credit score, "
                    "reducing the loan amount, or raising income may help.")


# ════════════════════════════════════════════════════════════
#  ROUTES
# ════════════════════════════════════════════════════════════

@app.route("/")
def index():
    """Serve the single-page application."""
    return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
    """
    Accept JSON, run inference, return structured result.

    Request JSON
    ─────────────
    { "income": float, "credit_score": float,
      "loan_amount": float, "years_employed": float }

    Success (200)
    ─────────────
    { "approved": bool, "prediction_label": str,
      "confidence": float, "risk_message": str,
      "feature_importance": {str: float},
      "input_summary": {str: str} }
    """
    if MODEL is None:
        return jsonify({"error": "Model unavailable — contact the administrator."}), 503

    body = request.get_json(silent=True)
    if not body:
        return jsonify({"error": "Request body must be valid JSON."}), 400

    # ── Validate ─────────────────────────────────────────────
    errors, parsed = {}, {}
    for field, (label, lo, hi) in FIELD_RULES.items():
        raw = body.get(field)
        if raw is None or str(raw).strip() == "":
            errors[field] = f"{label} is required."
            continue
        try:
            val = float(raw)
        except (ValueError, TypeError):
            errors[field] = f"{label} must be a number."
            continue
        if not (lo <= val <= hi):
            errors[field] = f"{label} must be between {lo:,} and {hi:,}."
            continue
        parsed[field] = val

    if errors:
        return jsonify({"error": "Validation failed.", "details": errors}), 422

    # ── Inference ────────────────────────────────────────────
    # Use DataFrame so column names match training
    df = pd.DataFrame([parsed])[FEATURE_ORDER]
    try:
        prediction    = int(MODEL.predict(df)[0])
        probabilities = MODEL.predict_proba(df)[0]
        confidence    = round(float(max(probabilities)) * 100, 1)
        approved      = prediction == 1
    except Exception as exc:
        return jsonify({"error": f"Prediction error: {exc}"}), 500

    return jsonify({
        "approved":           approved,
        "prediction_label":   "Approved" if approved else "Rejected",
        "confidence":         confidence,
        "risk_message":       build_risk_message(approved, confidence, parsed),
        "feature_importance": FEATURE_IMPORTANCE,
        "input_summary": {
            "Income":         f"${parsed['income']:,.0f}",
            "Credit Score":   int(parsed["credit_score"]),
            "Loan Amount":    f"${parsed['loan_amount']:,.0f}",
            "Years Employed": parsed["years_employed"],
        },
    })


@app.route("/health")
def health():
    """Lightweight health-check for deployment platforms."""
    return jsonify({
        "status":       "ok",
        "model_loaded": MODEL is not None,
        "model_type":   type(MODEL).__name__ if MODEL else None,
    })


# ── Entry point ──────────────────────────────────────────────
if __name__ == "__main__":
    port  = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug)
