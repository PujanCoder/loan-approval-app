/* ================================================================
   LoanIQ — Frontend JavaScript
   Handles: form validation · API calls · result display ·
            slider sync · Chart.js · prediction history ·
            dark/light toggle · mobile menu · scroll animations
   ================================================================ */

'use strict';

// ── Singleton chart reference ─────────────────────────────────────
let impChart = null;

/* ================================================================
   THEME TOGGLE
   ================================================================ */
const html      = document.documentElement;
const themeBtn  = document.getElementById('themeBtn');
const themeIcon = document.getElementById('themeIcon');

// Restore saved preference
applyTheme(localStorage.getItem('loaniq_theme') || 'dark');

themeBtn.addEventListener('click', () => {
  const next = html.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  localStorage.setItem('loaniq_theme', next);
});

function applyTheme(t) {
  html.dataset.theme  = t;
  themeIcon.className = t === 'dark' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
  // redraw chart if it exists (colours depend on theme)
  if (impChart) redrawChart(impChart._lastData);
}

/* ================================================================
   MOBILE HAMBURGER MENU
   ================================================================ */
const hamburger  = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');

hamburger.addEventListener('click', () => mobileMenu.classList.toggle('open'));
function closeMobileMenu() { mobileMenu.classList.remove('open'); }

/* ================================================================
   NAVBAR SHADOW ON SCROLL
   ================================================================ */
window.addEventListener('scroll', () => {
  document.getElementById('navbar').style.boxShadow =
    window.scrollY > 10 ? '0 4px 24px rgba(0,0,0,.25)' : '';
}, { passive: true });

/* ================================================================
   SLIDER  ↔  INPUT  SYNC
   ================================================================ */
const FIELDS = ['income', 'credit_score', 'loan_amount', 'years_employed'];

// Wire both directions for every field
FIELDS.forEach(id => {
  document.getElementById(id).addEventListener('input', e => {
    const v = parseFloat(e.target.value);
    if (!isNaN(v)) {
      document.getElementById('sl-' + id).value = v;
      updateSliderLabel(id, v);
    }
  });
});

/**
 * Called by oninput on each <input type="range">.
 * Updates the number input + the displayed label.
 */
function linkSlider(id, rawVal) {
  const v = parseFloat(rawVal);
  document.getElementById(id).value = v;
  updateSliderLabel(id, v);
}

/** Format and display the slider value label. */
function updateSliderLabel(id, v) {
  const label = document.getElementById('sv-' + id);
  if (id === 'income' || id === 'loan_amount') {
    label.textContent = '$' + fmtNum(v);
  } else if (id === 'credit_score') {
    label.textContent = v;
    refreshCreditBadge(v);
  } else {
    label.textContent = v;
  }
}

/** Colour-coded credit-score badge inside the input row. */
function refreshCreditBadge(score) {
  const badge = document.getElementById('cs-badge');
  const [label, r, g, b] = creditMeta(score);
  badge.textContent            = label;
  badge.style.background       = `rgba(${r},${g},${b},.14)`;
  badge.style.color            = `rgb(${r},${g},${b})`;
  badge.style.border           = `1px solid rgba(${r},${g},${b},.30)`;
}

function creditMeta(s) {
  if (s >= 800) return ['Exceptional', 34,  197, 94 ];
  if (s >= 740) return ['Very Good',   34,  197, 94 ];
  if (s >= 670) return ['Good',        34,  197, 94 ];
  if (s >= 580) return ['Fair',        245, 158, 11 ];
  return             ['Poor',          239, 68,  68 ];
}

// Initialise all labels & sliders on page load
(function initSliders() {
  const defaults = { income: 60000, credit_score: 720, loan_amount: 150000, years_employed: 5 };
  FIELDS.forEach(id => {
    document.getElementById(id).value      = defaults[id];
    document.getElementById('sl-' + id).value = defaults[id];
    updateSliderLabel(id, defaults[id]);
  });
})();

/* ================================================================
   FORM SUBMIT
   ================================================================ */
const form      = document.getElementById('loanForm');
const submitBtn = document.getElementById('submitBtn');
const btnText   = document.getElementById('btn-text');
const btnLoader = document.getElementById('btn-loader');

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (!validateForm()) return;

  setLoading(true);

  const payload = {
    income:         +document.getElementById('income').value,
    credit_score:   +document.getElementById('credit_score').value,
    loan_amount:    +document.getElementById('loan_amount').value,
    years_employed: +document.getElementById('years_employed').value,
  };

  try {
    const res  = await fetch('/predict', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      if (data.details) {
        Object.entries(data.details).forEach(([f, m]) => showErr(f, m));
      }
      showToast(data.error || 'Prediction failed — please try again.');
      return;
    }

    renderResult(data);
    pushHistory(payload, data);

  } catch {
    showToast('Network error — is the server running?');
  } finally {
    setLoading(false);
  }
});

/* ================================================================
   RENDER RESULT
   ================================================================ */
function renderResult(data) {
  const approved = data.approved;
  const conf     = data.confidence;

  // Swap cards
  document.getElementById('resultPlaceholder').classList.add('hidden');
  const card = document.getElementById('resultCard');
  card.classList.remove('hidden');
  card.classList.add('anim-in');

  // Banner
  const banner = document.getElementById('resBanner');
  banner.className = 'res-banner ' + (approved ? 'approved' : 'rejected');
  document.getElementById('resEmoji').textContent = approved ? '✅' : '❌';
  document.getElementById('resLabel').textContent = approved ? 'Loan Approved!' : 'Loan Rejected';
  document.getElementById('resSub').textContent   =
    `AI Confidence: ${conf}%  ·  Random Forest Classifier`;

  // Confidence bar (CSS transition does the animation)
  document.getElementById('confPct').textContent  = conf + '%';
  const fill = document.getElementById('confFill');
  fill.className = 'conf-fill ' + (approved ? 'approved' : 'rejected');
  setTimeout(() => { fill.style.width = conf + '%'; }, 60);

  // Risk message
  document.getElementById('riskMsg').textContent = data.risk_message;

  // Summary tiles
  const grid = document.getElementById('summaryGrid');
  grid.innerHTML = Object.entries(data.input_summary)
    .map(([k, v]) => `
      <div class="sum-item">
        <div class="sum-label">${k}</div>
        <div class="sum-value">${v}</div>
      </div>`)
    .join('');

  // Feature importance chart
  renderChart(data.feature_importance);

  // Scroll into view on mobile
  if (window.innerWidth < 920) {
    setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  }
}

/* ================================================================
   CHART.JS — FEATURE IMPORTANCE BAR CHART
   ================================================================ */
function renderChart(importanceObj) {
  const ctx    = document.getElementById('impChart').getContext('2d');
  const labels = Object.keys(importanceObj);
  const values = Object.values(importanceObj);

  // Destroy previous instance to avoid canvas leak
  if (impChart) { impChart.destroy(); impChart = null; }

  const dark      = html.dataset.theme === 'dark';
  const textColor = dark ? '#94a3b8' : '#475569';
  const gridColor = dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)';

  impChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Importance (%)',
        data: values,
        backgroundColor: [
          'rgba(99,102,241,.76)',
          'rgba(139,92,246,.76)',
          'rgba(6,182,212,.76)',
          'rgba(249,115,22,.76)',
        ],
        borderColor: ['#6366f1','#8b5cf6','#06b6d4','#f97316'],
        borderWidth: 1.5,
        borderRadius: 8,
        borderSkipped: false,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => ` ${c.parsed.y}% importance` } },
      },
      scales: {
        x: {
          ticks: { color: textColor, font: { size: 11 } },
          grid:  { display: false },
        },
        y: {
          beginAtZero: true, max: 100,
          ticks: { color: textColor, font: { size: 11 }, callback: v => v + '%' },
          grid:  { color: gridColor },
        },
      },
      animation: { duration: 900, easing: 'easeOutQuart' },
    },
  });
  // stash data for theme-switch redraws
  impChart._lastData = importanceObj;
}

/** Rebuild chart with same data when theme changes. */
function redrawChart(data) {
  if (data) renderChart(data);
}

/* ================================================================
   FORM VALIDATION (client-side)
   ================================================================ */
const RULES = {
  income:         { label: 'Annual Income',   min: 1_000,   max: 10_000_000 },
  credit_score:   { label: 'Credit Score',    min: 300,     max: 850        },
  loan_amount:    { label: 'Loan Amount',     min: 1_000,   max: 5_000_000  },
  years_employed: { label: 'Years Employed',  min: 0,       max: 50         },
};

function validateForm() {
  clearErrors();
  let ok = true;

  FIELDS.forEach(id => {
    const { label, min, max } = RULES[id];
    const raw  = document.getElementById(id).value.trim();
    const wrap = document.getElementById(id).closest('.input-row');

    if (!raw) {
      showErr(id, `${label} is required.`);
      wrap.classList.add('is-err'); ok = false; return;
    }
    const num = parseFloat(raw);
    if (isNaN(num)) {
      showErr(id, `${label} must be a number.`);
      wrap.classList.add('is-err'); ok = false; return;
    }
    if (num < min || num > max) {
      showErr(id, `${label} must be between ${fmtNum(min)} and ${fmtNum(max)}.`);
      wrap.classList.add('is-err'); ok = false;
    }
  });

  return ok;
}

function showErr(id, msg) {
  const el = document.getElementById('e-' + id);
  if (el) el.textContent = msg;
  const input = document.getElementById(id);
  if (input) input.closest('.input-row')?.classList.add('is-err');
}

function clearErrors() {
  FIELDS.forEach(id => {
    const err = document.getElementById('e-' + id);
    if (err) err.textContent = '';
    document.getElementById(id)?.closest('.input-row')?.classList.remove('is-err');
  });
}

/* ================================================================
   PREDICTION HISTORY  (localStorage — up to 50 entries)
   ================================================================ */
const HIST_KEY = 'loaniq_history';

function getHistory() {
  try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]'); }
  catch { return []; }
}
function saveHistory(arr) {
  localStorage.setItem(HIST_KEY, JSON.stringify(arr.slice(0, 50)));
}

function pushHistory(inputs, result) {
  const entry = {
    t:  new Date().toLocaleTimeString(),
    inc: inputs.income,
    cs:  inputs.credit_score,
    la:  inputs.loan_amount,
    ye:  inputs.years_employed,
    ok:  result.approved,
    pct: result.confidence,
  };
  const hist = getHistory();
  hist.unshift(entry);
  saveHistory(hist);
  renderHistory();
}

function renderHistory() {
  const hist  = getHistory();
  const tbody = document.getElementById('histBody');
  const count = document.getElementById('histCount');

  if (!hist.length) {
    tbody.innerHTML = `<tr><td colspan="8" class="hist-empty" id="histEmpty">
      <i class="fa-solid fa-clock-rotate-left"></i> Make a prediction to see it here
    </td></tr>`;
    count.textContent = 'No predictions yet';
    return;
  }

  count.textContent = `${hist.length} prediction${hist.length !== 1 ? 's' : ''}`;

  tbody.innerHTML = hist.map((e, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>$${fmtNum(e.inc)}</td>
      <td>${e.cs}</td>
      <td>$${fmtNum(e.la)}</td>
      <td>${e.ye}</td>
      <td><span class="badge ${e.ok ? 'badge-ok' : 'badge-no'}">
        ${e.ok ? '✅ Approved' : '❌ Rejected'}
      </span></td>
      <td>${e.pct}%</td>
      <td>${e.t}</td>
    </tr>`).join('');
}

function clearHistory() {
  if (!confirm('Clear all prediction history?')) return;
  localStorage.removeItem(HIST_KEY);
  renderHistory();
  showToast('History cleared.');
}

// Load history on page open
renderHistory();

/* ================================================================
   RESET FORM
   ================================================================ */
function resetForm() {
  form.reset();
  clearErrors();

  const defaults = { income: 60000, credit_score: 720, loan_amount: 150000, years_employed: 5 };
  FIELDS.forEach(id => {
    document.getElementById(id).value         = defaults[id];
    document.getElementById('sl-' + id).value = defaults[id];
    updateSliderLabel(id, defaults[id]);
  });

  document.getElementById('resultCard').classList.add('hidden');
  document.getElementById('resultPlaceholder').classList.remove('hidden');

  if (impChart) { impChart.destroy(); impChart = null; }

  document.getElementById('confFill').style.width = '0%';

  window.scrollTo({ top: document.getElementById('predictor').offsetTop - 80, behavior: 'smooth' });
}

/* ================================================================
   LOADING STATE
   ================================================================ */
function setLoading(on) {
  submitBtn.disabled = on;
  btnText.classList.toggle('hidden', on);
  btnLoader.classList.toggle('hidden', !on);
}

/* ================================================================
   TOAST NOTIFICATION
   ================================================================ */
let toastTimer = null;
function showToast(msg, ms = 3600) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ================================================================
   SCROLL-IN ANIMATIONS  (IntersectionObserver)
   ================================================================ */
const io = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('anim-in');
      io.unobserve(e.target);
    }
  });
}, { threshold: 0.10 });

document.querySelectorAll('.glass-card, .step-card').forEach(el => io.observe(el));

/* ================================================================
   UTILITY
   ================================================================ */
function fmtNum(n) {
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: 0 });
}
