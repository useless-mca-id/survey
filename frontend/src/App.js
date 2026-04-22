import { useState, useCallback, useMemo } from 'react';
import './App.css';

/* ─── Survey data ────────────────────────────────────── */

const DEPARTMENTS = [
  'Engineering', 'Design', 'Marketing', 'Sales',
  'Human Resources', 'Finance', 'Operations', 'Customer Support',
];

const SATISFACTION = [
  { value: 'very-satisfied',   label: 'Very Satisfied' },
  { value: 'satisfied',        label: 'Satisfied' },
  { value: 'neutral',          label: 'Neutral' },
  { value: 'dissatisfied',     label: 'Dissatisfied' },
  { value: 'very-dissatisfied',label: 'Very Dissatisfied' },
];

const IMPROVEMENTS = [
  { value: 'communication',     label: 'Communication' },
  { value: 'work-life-balance', label: 'Work–Life Balance' },
  { value: 'career-growth',     label: 'Career Growth' },
  { value: 'compensation',      label: 'Compensation & Benefits' },
  { value: 'management',        label: 'Management Quality' },
  { value: 'tools',             label: 'Tools & Resources' },
  { value: 'culture',           label: 'Company Culture' },
  { value: 'recognition',       label: 'Recognition & Rewards' },
];

const NPS_TEXT = {
  1: 'Not at all likely',
  2: 'Very unlikely',
  3: 'Unlikely',
  4: 'Somewhat unlikely',
  5: 'Neutral',
  6: 'Somewhat likely',
  7: 'Likely',
  8: 'Very likely',
  9: 'Extremely likely',
  10: 'Absolutely!',
};

const STEP_TITLES = ['Details', 'Satisfaction', 'Ratings', 'Improvements', 'Feedback'];

/* ─── Stars ──────────────────────────────────────────── */

function Stars({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="stars-row">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={`star-btn${n <= value ? ' lit' : ''}${n <= hover && n > value ? ' glow' : ''}`}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
          aria-label={`${n} star`}
          id={`star-${n}`}
        >
          ★
        </button>
      ))}
      {value > 0 && <span className="star-val">{value} / 5</span>}
    </div>
  );
}

/* ─── Circular progress ─────────────────────────────── */

function ProgressRing({ pct, answered, total }) {
  const r = 22;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="progress-ring-wrap">
      <div className="progress-ring">
        <svg width="52" height="52" viewBox="0 0 52 52">
          <circle className="ring-bg" cx="26" cy="26" r={r} />
          <circle
            className="ring-fill"
            cx="26" cy="26" r={r}
            strokeDasharray={circ}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="ring-text">{pct}%</div>
      </div>
      <div className="progress-meta">
        <span className="pm-title">{answered} of {total}</span>
        <span className="pm-sub">questions answered</span>
      </div>
    </div>
  );
}

/* ─── App ────────────────────────────────────────────── */

function App() {
  const [step, setStep] = useState(0);
  const [data, setData] = useState({
    fullName: '',
    email: '',
    department: '',
    role: '',
    satisfaction: '',
    rating: 0,
    recommend: 5,
    improvements: [],
    feedback: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

  const set = useCallback((k, v) => setData((p) => ({ ...p, [k]: v })), []);

  const toggleImp = useCallback((v) => {
    setData((p) => ({
      ...p,
      improvements: p.improvements.includes(v)
        ? p.improvements.filter((x) => x !== v)
        : [...p.improvements, v],
    }));
  }, []);

  /* progress */
  const answered = useMemo(() => {
    let c = 0;
    if (data.fullName.trim()) c++;
    if (data.email.trim()) c++;
    if (data.department) c++;
    if (data.role.trim()) c++;
    if (data.satisfaction) c++;
    if (data.rating > 0) c++;
    if (data.recommend !== 5) c++;
    if (data.improvements.length) c++;
    if (data.feedback.trim()) c++;
    return c;
  }, [data]);

  const total = 9;
  const pct = Math.round((answered / total) * 100);

  /* step completion */
  const stepDone = useMemo(() => [
    !!(data.fullName.trim() && data.email.trim() && data.department),
    !!data.satisfaction,
    data.rating > 0,
    data.improvements.length > 0,
    !!data.feedback.trim(),
  ], [data]);

  const canSubmit = data.fullName.trim() && data.email.trim() && data.department && data.satisfaction;

  const handleSubmit = async () => {
    if (!canSubmit || submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await fetch(`${API_URL}/api/responses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Submission failed');
      }
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err.message || 'Could not connect to server');
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setData({
      fullName: '', email: '', department: '', role: '',
      satisfaction: '', rating: 0, recommend: 5,
      improvements: [], feedback: '',
    });
    setStep(0);
    setSubmitted(false);
    setSubmitError('');
  };

  /* ── helpers ── */
  const satLabel = SATISFACTION.find((s) => s.value === data.satisfaction)?.label;
  const impLabels = IMPROVEMENTS.filter((a) => data.improvements.includes(a.value)).map((a) => a.label);
  const hasSummary = answered > 0;

  /* ── render steps ── */
  const renderStep = () => {
    switch (step) {
      /* ─ 0: Personal Details ─ */
      case 0:
        return (
          <div className="form-section" key="s0">
            <div className="form-section-header">
              <h2>Personal Details</h2>
              <p>Tell us a bit about yourself so we can segment results.</p>
            </div>

            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="fullName">
                  Full Name <span className="req">*</span>
                </label>
                <input
                  id="fullName" className="text-field" type="text"
                  placeholder="Jane Cooper"
                  value={data.fullName}
                  onChange={(e) => set('fullName', e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="email">
                  Work Email <span className="req">*</span>
                </label>
                <input
                  id="email" className="text-field" type="email"
                  placeholder="jane@company.com"
                  value={data.email}
                  onChange={(e) => set('email', e.target.value)}
                />
              </div>
            </div>

            <div className="field-row">
              <div className="field">
                <label className="field-label" htmlFor="department">
                  Department <span className="req">*</span>
                </label>
                <select
                  id="department" className="select-field"
                  value={data.department}
                  onChange={(e) => set('department', e.target.value)}
                >
                  <option value="">Choose one…</option>
                  {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="role">Job Title</label>
                <input
                  id="role" className="text-field" type="text"
                  placeholder="Senior Designer"
                  value={data.role}
                  onChange={(e) => set('role', e.target.value)}
                />
              </div>
            </div>
          </div>
        );

      /* ─ 1: Satisfaction ─ */
      case 1:
        return (
          <div className="form-section" key="s1">
            <div className="form-section-header">
              <h2>Overall Satisfaction</h2>
              <p>How do you feel about your current role and work environment?</p>
            </div>

            <div className="tile-grid">
              {SATISFACTION.map((opt) => (
                <div
                  key={opt.value}
                  className={`tile${data.satisfaction === opt.value ? ' picked' : ''}`}
                  onClick={() => set('satisfaction', opt.value)}
                  id={`sat-${opt.value}`}
                >
                  <span className="indicator" />
                  <span className="tile-text">{opt.label}</span>
                </div>
              ))}
            </div>
          </div>
        );

      /* ─ 2: Ratings ─ */
      case 2:
        return (
          <div className="form-section" key="s2">
            <div className="form-section-header">
              <h2>Experience Ratings</h2>
              <p>Rate your workplace experience and likelihood to recommend.</p>
            </div>

            <div className="field">
              <label className="field-label">Overall Experience</label>
              <Stars value={data.rating} onChange={(v) => set('rating', v)} />
            </div>

            <div className="field" style={{ marginTop: 28 }}>
              <label className="field-label">
                How likely are you to recommend this workplace? (1–10)
              </label>
              <div className="slider-track">
                <input
                  type="range" className="slider-input"
                  min={1} max={10}
                  value={data.recommend}
                  onChange={(e) => set('recommend', Number(e.target.value))}
                  id="recommend-slider"
                />
                <div className="slider-ends">
                  <span>Not likely</span>
                  <span>Very likely</span>
                </div>
                <div className="slider-readout">
                  {data.recommend} — {NPS_TEXT[data.recommend]}
                </div>
              </div>
            </div>
          </div>
        );

      /* ─ 3: Improvements ─ */
      case 3:
        return (
          <div className="form-section" key="s3">
            <div className="form-section-header">
              <h2>Areas for Improvement</h2>
              <p>Select all the areas where you think we can do better.</p>
            </div>

            <div className="tile-grid horizontal">
              {IMPROVEMENTS.map((area) => (
                <div
                  key={area.value}
                  className={`tile${data.improvements.includes(area.value) ? ' picked' : ''}`}
                  onClick={() => toggleImp(area.value)}
                  id={`imp-${area.value}`}
                >
                  <span className="indicator-box" />
                  <span className="tile-text">{area.label}</span>
                </div>
              ))}
            </div>
          </div>
        );

      /* ─ 4: Feedback ─ */
      case 4:
        return (
          <div className="form-section" key="s4">
            <div className="form-section-header">
              <h2>Additional Feedback</h2>
              <p>Anything else on your mind? We read every response.</p>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="feedback">Your thoughts</label>
              <textarea
                id="feedback" className="textarea-field"
                placeholder="Share any additional suggestions, concerns, or ideas…"
                value={data.feedback}
                onChange={(e) => set('feedback', e.target.value)}
              />
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  /* ──────────────────── JSX ──────────────────── */
  return (
    <div className="survey-shell">
      {/* ── Form column ── */}
      <main className="form-column">
        <div className="form-brand">
          <div className="brand-mark">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 11l3 3L22 4" />
              <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
            </svg>
          </div>
          <span className="brand-name">Pulse Survey</span>
        </div>

        <div className="form-intro">
          <h1>Workplace Experience<br />Survey 2026</h1>
          <p>
            Your honest feedback shapes our culture. All responses are
            anonymous and reviewed by leadership quarterly.
          </p>
        </div>

        {/* Step tabs */}
        <nav className="step-nav" role="tablist">
          {STEP_TITLES.map((title, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              className={`step-tab${i === step ? ' active' : ''}${stepDone[i] && i !== step ? ' done' : ''}`}
              onClick={() => setStep(i)}
              id={`step-${i}`}
            >
              <span className="step-dot">
                {stepDone[i] && i !== step ? '✓' : i + 1}
              </span>
              {title}
            </button>
          ))}
        </nav>

        {/* Active step */}
        {renderStep()}

        {/* Nav buttons */}
        <div className="form-nav">
          {step > 0 ? (
            <button
              type="button"
              className="nav-btn secondary"
              onClick={() => setStep(step - 1)}
              id="prev-btn"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              Previous
            </button>
          ) : (
            <div className="nav-placeholder" />
          )}

          {step < STEP_TITLES.length - 1 ? (
            <button
              type="button"
              className="nav-btn primary"
              onClick={() => setStep(step + 1)}
              id="next-btn"
            >
              Continue
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          ) : (
            <button
              type="button"
              className="nav-btn primary"
              disabled={!canSubmit || submitting}
              onClick={handleSubmit}
              id="submit-inline"
            >
              {submitting ? 'Submitting…' : 'Submit Survey'}
              {!submitting && (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 11l3 3L22 4" />
                </svg>
              )}
            </button>
          )}
        </div>
      </main>

      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <div className="sidebar-head">
          <h2>Response Summary</h2>
          <p>Updated live as you answer</p>
        </div>

        <ProgressRing pct={pct} answered={answered} total={total} />

        <div className="summary-list">
          {!hasSummary && (
            <div className="summary-empty">
              <div className="empty-glyph">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--text-inverse-muted)' }}>
                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                  <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" />
                </svg>
              </div>
              <p>Your answers will appear here as you fill out each section.</p>
            </div>
          )}

          {data.fullName.trim() && (
            <div className="s-item">
              <div className="s-item-label">Name</div>
              <div className="s-item-value">{data.fullName}</div>
            </div>
          )}
          {data.email.trim() && (
            <div className="s-item">
              <div className="s-item-label">Email</div>
              <div className="s-item-value">{data.email}</div>
            </div>
          )}
          {data.department && (
            <div className="s-item">
              <div className="s-item-label">Department</div>
              <div className="s-item-value">{data.department}</div>
            </div>
          )}
          {data.role.trim() && (
            <div className="s-item">
              <div className="s-item-label">Job Title</div>
              <div className="s-item-value">{data.role}</div>
            </div>
          )}
          {data.satisfaction && (
            <div className="s-item">
              <div className="s-item-label">Satisfaction</div>
              <div className="s-item-value">{satLabel}</div>
            </div>
          )}
          {data.rating > 0 && (
            <div className="s-item">
              <div className="s-item-label">Experience</div>
              <div className="s-item-value">
                <span className="stars-display">
                  {'★'.repeat(data.rating)}{'☆'.repeat(5 - data.rating)}
                </span>
                {' '}{data.rating}/5
              </div>
            </div>
          )}
          {data.recommend !== 5 && (
            <div className="s-item">
              <div className="s-item-label">Recommend</div>
              <div className="s-item-value">
                {data.recommend}/10 — {NPS_TEXT[data.recommend]}
              </div>
            </div>
          )}
          {impLabels.length > 0 && (
            <div className="s-item">
              <div className="s-item-label">Improvements</div>
              <div className="s-item-value">
                {impLabels.map((l) => <span key={l} className="tag">{l}</span>)}
              </div>
            </div>
          )}
          {data.feedback.trim() && (
            <div className="s-item">
              <div className="s-item-label">Feedback</div>
              <div className="s-item-value" style={{ fontStyle: 'italic', opacity: 0.85 }}>
                "{data.feedback}"
              </div>
            </div>
          )}
        </div>

        <div className="sidebar-foot">
          <button
            className="submit-btn-main"
            disabled={!canSubmit || submitting}
            onClick={handleSubmit}
            id="submit-survey"
          >
            {submitting ? 'Submitting…' : 'Submit Survey'}
            {!submitting && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            )}
          </button>
          {!canSubmit && (
            <div className="submit-hint">
              Please complete required fields to submit
            </div>
          )}
          {submitError && (
            <div className="submit-hint" style={{ color: '#e85c5c', marginTop: 8 }}>
              {submitError}
            </div>
          )}
        </div>
      </aside>

      {/* ── Success Modal ── */}
      {submitted && (
        <div className="modal-backdrop" id="success-overlay">
          <div className="modal-card">
            <div className="modal-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 11l3 3L22 4" />
              </svg>
            </div>
            <h2>Thank You!</h2>
            <p>
              Your response has been recorded. We genuinely appreciate your
              time — your feedback drives meaningful change across the organisation.
            </p>
            <button onClick={reset} id="reset-btn">Submit Another Response</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
