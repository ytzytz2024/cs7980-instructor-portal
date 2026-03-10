import { useEffect, useState } from 'react';
import {
  LineChart, Line, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { analyticsApi } from '../api/analytics';

// ─── Mock data ────────────────────────────────────────────────────────────────
// Shown as a fallback when the backend is unreachable (e.g. during local dev
// without the server running). Field names mirror the real API response so
// the rendering code works identically for both real and mock data.
const MOCK = {
  active_learners:    { value: 24,  change: '+12%' },
  completion_rate:    { value: '78%', change: '+5%' },
  avg_time_on_task:   { value: '18m', change: '-3m' },
  at_risk_learners:   { value: 3,   change: '±0' },
  weekly_participation: [
    { day: 'Mon', count: 18 }, { day: 'Tue', count: 22 },
    { day: 'Wed', count: 20 }, { day: 'Thu', count: 24 },
    { day: 'Fri', count: 19 }
  ],
  hint_usage_by_scenario: [
    { scenario_id: 'XSS Attack', avg_hints: 42 },
    { scenario_id: 'CSRF',       avg_hints: 35 },
    { scenario_id: 'Auth Bypass', avg_hints: 48 }
  ],
  // early_warning_indicators: learners who may need instructor attention
  early_warning_indicators: [
    { username: 'Alex Chen',    reason: 'Excessive retries (12 attempts)' },
    { username: 'Maria Garcia', reason: 'High hint dependency (8 hints/scenario)' },
    { username: 'John Smith',   reason: 'Long decision delays (avg 5.2m)' }
  ]
};

// Color coding for the risk-level dots next to each at-risk learner row
const RISK_COLORS = ['#ef4444', '#f59e0b', '#f59e0b'];

// ─── StatCard ─────────────────────────────────────────────────────────────────
// Reusable summary card showing a single KPI: icon, label, value, and change delta.
// changeColor defaults to green; pass '#ef4444' for metrics where a rise is bad.
function StatCard({ icon, label, value, change, changeColor }) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statTop}>
        <div style={styles.statIcon}>{icon}</div>
        <span style={{ fontSize: 12, color: changeColor || '#10b981', fontWeight: 500 }}>{change}</span>
      </div>
      <div style={styles.statLabel}>{label}</div>
      <div style={styles.statValue}>{value}</div>
    </div>
  );
}

// ─── DashboardPage ────────────────────────────────────────────────────────────
// Fetches analytics data once on mount and renders:
//   1. Four KPI stat cards (active learners, completion rate, time on task, at-risk count)
//   2. Two charts side by side (weekly participation line chart, hint usage bar chart)
//   3. Early warning indicators table (learners flagged by the analytics system)
// Falls back to MOCK data silently if the API call fails.

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    analyticsApi.dashboard()
      .then(setData)
      .catch(() => setData(MOCK)); // fail silently — show mock instead of an error page
  }, []);

  // Use MOCK as the initial render value so the page is never blank on first paint
  const d = data || MOCK;

  return (
    <div style={styles.page}>
      {/* ── Page header ── */}
      <div style={styles.header}>
        <h1 style={styles.title}>Dashboard</h1>
        <p style={styles.subtitle}>Overview of learner activity and performance</p>
      </div>

      {error && <div style={styles.error}>{error}</div>}

      {/* ── KPI stat cards (4-column grid) ── */}
      <div style={styles.statsRow}>
        <StatCard
          icon={<PeopleIcon />}
          label="Active Learners"
          value={d.active_learners?.value ?? d.active_learners}
          change={d.active_learners?.change ?? ''}
        />
        <StatCard
          icon={<CheckIcon />}
          label="Completion Rate"
          // Backend may return a raw number (78) or a pre-formatted string ("78%")
          value={(() => { const v = d.completion_rate?.value ?? d.completion_rate; return typeof v === 'number' ? `${v}%` : v; })()}
          change={d.completion_rate?.change != null ? (typeof d.completion_rate.change === 'number' ? `${d.completion_rate.change > 0 ? '+' : ''}${d.completion_rate.change}%` : d.completion_rate.change) : ''}
        />
        <StatCard
          icon={<ClockIcon />}
          label="Avg. Time on Task"
          // Backend may return a raw number (18) or a pre-formatted string ("18m")
          value={(() => { const v = d.avg_time_on_task?.value ?? d.avg_time_on_task; return typeof v === 'number' ? `${v}m` : v; })()}
          change={d.avg_time_on_task?.change != null ? (typeof d.avg_time_on_task.change === 'number' ? `${d.avg_time_on_task.change}m` : d.avg_time_on_task.change) : ''}
          changeColor="#ef4444" // red: an increase in time is undesirable
        />
        <StatCard
          icon={<AlertIcon />}
          label="At-Risk Learners"
          value={d.at_risk_learners?.value ?? d.at_risk_learners}
          change={d.at_risk_learners?.change ?? ''}
          changeColor="#6b7280"
        />
      </div>

      {/* ── Charts row (2-column grid) ── */}
      <div style={styles.chartsRow}>
        {/* Line chart: daily active learner counts for the current week */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>
            <TrendIcon /> Weekly Participation
          </h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={d.weekly_participation || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Bar chart: average hints requested per scenario — high values may indicate unclear content */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>
            <HintIcon /> Hint Usage by Scenario
          </h3>
          <ResponsiveContainer width="100%" height={200}>
            {/* Remap backend field names (scenario_id, avg_hints) to chart-friendly keys */}
            <BarChart data={(d.hint_usage_by_scenario || []).map(s => ({ scenario: s.scenario_id, hints: s.avg_hints }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="scenario" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="hints" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Early warning indicators ── */}
      {/* Lists learners flagged by the analytics system (excessive retries, hint overuse, etc.) */}
      <div style={styles.warnCard}>
        <h3 style={styles.warnTitle}>
          <span style={{ color: '#f59e0b', marginRight: 6 }}>⚠</span>
          Early Warning Indicators
        </h3>
        {(d.early_warning_indicators || []).map((s, i) => (
          <div key={i} style={styles.warnRow}>
            <span style={{ ...styles.dot, background: RISK_COLORS[i] }} />
            <div style={{ flex: 1 }}>
              <div style={styles.warnName}>{s.username || s.name}</div>
              <div style={styles.warnIssue}>{s.reason || s.issue}</div>
            </div>
            <button style={styles.interveneBtn}>Intervene</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── SVG Icons ────────────────────────────────────────────────────────────────

function PeopleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 00-3-3.87"/>
      <path d="M16 3.13a4 4 0 010 7.75"/>
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}
function ClockIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="2">
      <circle cx="12" cy="12" r="10"/>
      <polyline points="12 6 12 12 16 14"/>
    </svg>
  );
}
function AlertIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2">
      <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
      <line x1="12" y1="9" x2="12" y2="13"/>
      <line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
  );
}
function TrendIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2" style={{ marginRight: 6 }}>
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
      <polyline points="17 6 23 6 23 12"/>
    </svg>
  );
}
function HintIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="2" style={{ marginRight: 6 }}>
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="8" x2="12" y2="12"/>
      <line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = {
  page:     { padding: 32, maxWidth: 1100 },
  header:   { marginBottom: 24 },
  title:    { fontSize: 26, fontWeight: 700, color: '#111827', margin: 0 },
  subtitle: { fontSize: 14, color: '#6b7280', margin: '4px 0 0' },
  error:    { background: '#fef2f2', color: '#dc2626', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13 },

  statsRow: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 },
  statCard: { background: '#fff', borderRadius: 12, padding: '20px', border: '1px solid #e5e7eb' },
  statTop:  { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  statIcon: { width: 36, height: 36, borderRadius: 8, background: '#f9fafb', display: 'flex', alignItems: 'center', justifyContent: 'center' },
  statLabel:{ fontSize: 13, color: '#6b7280', marginBottom: 4 },
  statValue:{ fontSize: 28, fontWeight: 700, color: '#111827' },

  chartsRow:{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 },
  chartCard:{ background: '#fff', borderRadius: 12, padding: '20px 20px 12px', border: '1px solid #e5e7eb' },
  chartTitle:{ fontSize: 14, fontWeight: 600, color: '#374151', margin: '0 0 16px', display: 'flex', alignItems: 'center' },

  warnCard: { background: '#fff', borderRadius: 12, padding: 20, border: '1px solid #e5e7eb' },
  warnTitle:{ fontSize: 14, fontWeight: 600, color: '#374151', margin: '0 0 16px', display: 'flex', alignItems: 'center' },
  warnRow:  { display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid #f3f4f6' },
  dot:      { width: 8, height: 8, borderRadius: '50%', flexShrink: 0 },
  warnName: { fontSize: 14, fontWeight: 500, color: '#111827' },
  warnIssue:{ fontSize: 12, color: '#6b7280' },
  interveneBtn: {
    padding: '6px 14px', background: 'none', border: 'none',
    color: '#2563eb', fontSize: 13, fontWeight: 500, cursor: 'pointer'
  }
};
