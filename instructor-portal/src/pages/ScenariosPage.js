import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { scenariosApi } from '../api/scenarios';

// ─── Constants ────────────────────────────────────────────────────────────────

// The four workflow stages a scenario moves through.
// Tab order mirrors the typical review lifecycle: draft → pending_review → published → archived.
const TABS = [
  { key: 'pending_review', label: 'Pending Review' },
  { key: 'draft',          label: 'Drafts' },
  { key: 'published',      label: 'Published' },
  { key: 'archived',       label: 'Archived' }
];

// Filter options shown in the filter panel
const DIFFICULTIES = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
const TOPICS = ['SQL Injection', 'Cross-Site Scripting', 'CSRF', 'Incident Response',
                'Network Security', 'Authentication', 'Social Engineering', 'Binary Exploitation', 'Cryptography'];
const SCENARIO_TYPES = ['hands-on lab', 'quiz', 'ctf'];

// Color mapping for difficulty badges (background + text)
const DIFF_COLORS = {
  beginner:     { bg: '#dbeafe', text: '#1d4ed8' },
  intermediate: { bg: '#fef3c7', text: '#92400e' },
  advanced:     { bg: '#fce7f3', text: '#9d174d' },
  expert:       { bg: '#fee2e2', text: '#991b1b' }
};

// ─── Badge Components ─────────────────────────────────────────────────────────

// Colored pill showing difficulty level (e.g. "Beginner" in blue, "Expert" in red)
function DiffBadge({ difficulty }) {
  const c = DIFF_COLORS[difficulty?.toLowerCase()] || { bg: '#f3f4f6', text: '#374151' };
  return (
    <span style={{ ...styles.badge, background: c.bg, color: c.text }}>
      {difficulty}
    </span>
  );
}

// Colored pill showing workflow status (e.g. "pending review" in yellow, "published" in green)
function StatusBadge({ status }) {
  const MAP = {
    draft:          { bg: '#f3f4f6', text: '#374151' },
    pending_review: { bg: '#fef3c7', text: '#92400e' },
    published:      { bg: '#d1fae5', text: '#065f46' },
    archived:       { bg: '#e5e7eb', text: '#6b7280' }
  };
  const c = MAP[status] || MAP.draft;
  return (
    <span style={{ ...styles.badge, background: c.bg, color: c.text }}>
      {status?.replace('_', ' ')}
    </span>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

// Resolve a created_by value (instructor_id or username) to a display name.
// Checks the locally stored instructor object — if the ID matches, returns the username.
// Falls back to the raw value as-is (e.g. if created by a different instructor).
function resolveCreatedBy(createdBy) {
  if (!createdBy) return '—';
  try {
    const stored = JSON.parse(localStorage.getItem('instructor') || '{}');
    if (stored.instructor_id && stored.instructor_id === createdBy) return stored.username;
  } catch (_) {}
  return createdBy;
}

export default function ScenariosPage() {
  const navigate = useNavigate();

  // Active tab controls which status filter is applied to the scenario list
  const [tab, setTab]               = useState('pending_review');
  const [scenarios, setScenarios]   = useState([]);
  // counts holds the total for each tab so the badge numbers stay current
  const [counts, setCounts]         = useState({});
  // selected is the scenario currently shown in the right-side detail panel
  const [selected, setSelected]     = useState(null);
  const [loading, setLoading]       = useState(false);
  // actionLoading tracks which action button is in-flight (e.g. "publishABC123")
  const [actionLoading, setAction]  = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch]         = useState('');
  const [filters, setFilters]       = useState({ difficulty: [], topic: [], scenario_type: [] });
  const [listWidth, setListWidth]   = useState(260);
  const isDragging                  = useRef(false);
  const dragStartX                  = useRef(0);
  const dragStartWidth              = useRef(0);

  const onDividerMouseDown = useCallback((e) => {
    isDragging.current = true;
    dragStartX.current = e.clientX;
    dragStartWidth.current = listWidth;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMouseMove = (me) => {
      if (!isDragging.current) return;
      const delta = me.clientX - dragStartX.current;
      const next = Math.min(500, Math.max(160, dragStartWidth.current + delta));
      setListWidth(next);
    };
    const onMouseUp = () => {
      isDragging.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [listWidth]);

  // Fetch counts for all four tabs in parallel so the badges always reflect live totals.
  // useCallback prevents unnecessary re-creation across renders.
  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pr, dr, pub, arc] = await Promise.all([
        scenariosApi.list({ status: 'pending_review' }),
        scenariosApi.list({ status: 'draft' }),
        scenariosApi.list({ status: 'published' }),
        scenariosApi.list({ status: 'archived' })
      ]);
      setCounts({
        pending_review: pr.total,
        draft:          dr.total,
        published:      pub.total,
        archived:       arc.total
      });
    } catch {}
    setLoading(false);
  }, []);

  // Fetch the scenario list for the currently active tab, applying search and filters.
  // Re-runs automatically whenever tab, search, or filters change (via useEffect below).
  const fetchTab = useCallback(async () => {
    setLoading(true);
    try {
      const params = { status: tab };
      if (search) params.search = search;
      if (filters.difficulty.length === 1) params.difficulty = filters.difficulty[0];
      if (filters.topic.length === 1) params.topic = filters.topic[0];
      if (filters.scenario_type.length === 1) params.type = filters.scenario_type[0];
      const data = await scenariosApi.list(params);
      setScenarios(data.scenarios || []);
      // Keep the detail panel in sync: if the selected scenario was updated, refresh it;
      // if it was deleted or moved to another tab, clear the selection.
      setSelected(s => s ? (data.scenarios.find(x => x.scenario_id === s.scenario_id) || null) : null);
    } catch {
      setScenarios([]);
    }
    setLoading(false);
  }, [tab, search, filters]);

  useEffect(() => { fetchAll(); }, [fetchAll]);
  useEffect(() => { fetchTab(); }, [fetchTab]);

  // Generic action dispatcher — calls any scenariosApi method by name (publish, archive, etc.),
  // then refreshes both counts and the list so the UI reflects the new state.
  async function doAction(action, id) {
    setAction(action + id);
    try {
      await scenariosApi[action](id);
      await fetchAll();
      await fetchTab();
    } catch (e) {
      alert(e.message);
    }
    setAction('');
  }

  // Delete requires explicit confirmation because it is irreversible
  async function handleDelete(id) {
    if (!window.confirm('Delete this scenario? This cannot be undone.')) return;
    await doAction('delete', id);
  }

  // Toggle a single value in a multi-select filter array (adds if absent, removes if present)
  function toggleFilter(key, value) {
    setFilters(f => {
      const arr = f[key];
      return { ...f, [key]: arr.includes(value) ? arr.filter(x => x !== value) : [...arr, value] };
    });
  }

  function clearFilters() {
    setFilters({ difficulty: [], topic: [], scenario_type: [] });
  }

  const s = selected;

  return (
    <div style={styles.page}>
      {/* ── Page Header ── */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Scenario Management</h1>
          <p style={styles.subtitle}>Manage all your training scenarios in one place</p>
        </div>
      </div>

      {/* ── Toolbar: create button, search bar, filter toggle ── */}
      <div style={styles.toolbar}>
        <button style={styles.createBtn} onClick={() => navigate('/scenarios/new')}>
          <span style={{ marginRight: 6 }}>+</span> Create Scenario
        </button>
        <input
          style={styles.searchInput}
          placeholder="Search by title or topic…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <button style={styles.filterBtn} onClick={() => setShowFilters(v => !v)}>
          <FilterIcon /> Filters
        </button>
      </div>

      {/* ── Status Tabs with live counts ── */}
      <div style={styles.tabs}>
        {TABS.map(t => (
          <button
            key={t.key}
            style={{ ...styles.tab, ...(tab === t.key ? styles.tabActive : {}) }}
            onClick={() => { setTab(t.key); setSelected(null); }}
          >
            {t.label}
            {counts[t.key] !== undefined && (
              <span style={styles.tabCount}>{counts[t.key]}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── Main Body: three-column layout (list | detail | filters) ── */}
      <div style={styles.body}>

        {/* Left column: scrollable list of scenario cards for the active tab */}
        <div style={{ ...styles.list, width: listWidth }}>
          {loading && <div style={styles.empty}>Loading…</div>}
          {!loading && scenarios.length === 0 && (
            <div style={styles.empty}>No {tab.replace('_', ' ')} scenarios</div>
          )}
          {scenarios.map(sc => (
            <div
              key={sc.scenario_id}
              style={{
                ...styles.scenarioCard,
                ...(selected?.scenario_id === sc.scenario_id ? styles.scenarioCardSelected : {})
              }}
              onClick={() => setSelected(sc)}
            >
              <div style={styles.cardTop}>
                <span style={styles.cardTitle}>{sc.basic_info?.title}</span>
                <DiffBadge difficulty={sc.basic_info?.difficulty} />
              </div>
              <div style={styles.cardMeta}>
                <span style={styles.metaChip}>{sc.scenario_type?.toUpperCase()}</span>
                {sc.task_type && <span style={styles.metaChip}>{sc.task_type}</span>}
                <span style={{ ...styles.metaChip, color: '#6b7280' }}>{sc.basic_info?.topic}</span>
              </div>
              <div style={styles.cardDate}>
                {sc.metadata?.created_at ? new Date(sc.metadata.created_at).toLocaleDateString() : ''}
              </div>
            </div>
          ))}
        </div>

        {/* Drag handle between list and detail */}
        <div
          onMouseDown={onDividerMouseDown}
          onMouseEnter={e => e.currentTarget.style.background = '#d1d5db'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          style={styles.divider}
          title="Drag to resize"
        />

        {/* Center column: detail panel for the selected scenario */}
        <div style={styles.detail}>
          {!s ? (
            <div style={styles.empty}>Select a scenario to view details</div>
          ) : (
            <>
              <div style={styles.detailHeader}>
                <h2 style={styles.detailTitle}>{s.basic_info?.title}</h2>
                <StatusBadge status={s.metadata?.status} />
              </div>

              {/* Scenario description (from LLM-generated game_content) */}
              <Section label="Scenario">
                <p style={styles.prose}>{s.game_content?.description || <em style={{ color: '#9ca3af' }}>No content yet (draft)</em>}</p>
              </Section>

              {/* Hints are optional — only shown when present */}
              {s.game_content?.hints?.length > 0 && (
                <Section label={`Hints (${s.game_content.hints.length})`}>
                  <ol style={{ paddingLeft: 18, margin: 0 }}>
                    {s.game_content.hints.map((h, i) => (
                      <li key={i} style={styles.prose}>{h.content || h}</li>
                    ))}
                  </ol>
                </Section>
              )}

              {/* Learning objectives set by the instructor */}
              {s.basic_info?.learning_objectives?.length > 0 && (
                <Section label="Learning Outcomes">
                  <ul style={{ paddingLeft: 18, margin: 0 }}>
                    {s.basic_info.learning_objectives.map((o, i) => (
                      <li key={i} style={styles.prose}>{o}</li>
                    ))}
                  </ul>
                </Section>
              )}

              {/* Metadata row */}
              <div style={styles.metaRow}>
                <div>
                  <div style={styles.metaKey}>Created By</div>
                  <div style={styles.metaVal}>{resolveCreatedBy(s.metadata?.created_by)}</div>
                </div>
                <div>
                  <div style={styles.metaKey}>Created On</div>
                  <div style={styles.metaVal}>{s.metadata?.created_at ? new Date(s.metadata.created_at).toLocaleDateString() : '—'}</div>
                </div>
              </div>

              {/* Context-sensitive action buttons — shown based on current status */}
              <div style={styles.actions}>
                {s.metadata?.status === 'pending_review' && (
                  <>
                    <button
                      style={styles.actionPublish}
                      disabled={!!actionLoading}
                      onClick={() => doAction('publish', s.scenario_id)}
                    >✓ Approve & Publish</button>
                    <button
                      style={styles.actionRegen}
                      disabled={!!actionLoading}
                      onClick={() => doAction('regenerate', s.scenario_id)}
                    >↻ Regenerate</button>
                  </>
                )}
                {s.metadata?.status === 'draft' && (
                  <button
                    style={styles.actionPublish}
                    disabled={!!actionLoading}
                    onClick={() => doAction('generate', s.scenario_id)}
                  >⚡ Generate Content</button>
                )}
                {s.metadata?.status === 'published' && (
                  <button
                    style={styles.actionArchive}
                    disabled={!!actionLoading}
                    onClick={() => doAction('archive', s.scenario_id)}
                  >Archive</button>
                )}
                {s.metadata?.status === 'archived' && (
                  <button
                    style={styles.actionRestore}
                    disabled={!!actionLoading}
                    onClick={() => doAction('restore', s.scenario_id)}
                  >Restore</button>
                )}
                <button
                  style={styles.actionEdit}
                  onClick={() => navigate(`/scenarios/${s.scenario_id}/edit`)}
                >✎ Edit</button>
                <button
                  style={styles.actionDelete}
                  disabled={!!actionLoading}
                  onClick={() => handleDelete(s.scenario_id)}
                >🗑 Delete</button>
              </div>
            </>
          )}
        </div>

        {/* Right column: collapsible filter panel (toggled by the Filters button) */}
        {showFilters && (
          <div style={styles.filterPanel}>
            <div style={styles.filterHeader}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>Filters</span>
              <button style={styles.closeBtn} onClick={() => setShowFilters(false)}>✕</button>
            </div>

            <FilterGroup label="Difficulty Level">
              {DIFFICULTIES.map(d => (
                <label key={d} style={styles.filterLabel}>
                  <input
                    type="checkbox"
                    checked={filters.difficulty.includes(d.toLowerCase())}
                    onChange={() => toggleFilter('difficulty', d.toLowerCase())}
                    style={{ marginRight: 6 }}
                  />
                  {d}
                </label>
              ))}
            </FilterGroup>

            <FilterGroup label="Topic">
              {TOPICS.map(t => (
                <label key={t} style={styles.filterLabel}>
                  <input
                    type="checkbox"
                    checked={filters.topic.includes(t)}
                    onChange={() => toggleFilter('topic', t)}
                    style={{ marginRight: 6 }}
                  />
                  {t}
                </label>
              ))}
            </FilterGroup>

            <FilterGroup label="Scenario Type">
              {SCENARIO_TYPES.map(t => (
                <label key={t} style={styles.filterLabel}>
                  <input
                    type="checkbox"
                    checked={filters.scenario_type.includes(t)}
                    onChange={() => toggleFilter('scenario_type', t)}
                    style={{ marginRight: 6 }}
                  />
                  {t}
                </label>
              ))}
            </FilterGroup>

            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button style={styles.clearBtn} onClick={clearFilters}>Clear All</button>
              <button style={styles.applyBtn} onClick={() => setShowFilters(false)}>Apply Filters</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Helper Components ────────────────────────────────────────────────────────

// Labeled section wrapper used in the detail panel
function Section({ label, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={styles.sectionLabel}>{label}</div>
      {children}
    </div>
  );
}

// Labeled group wrapper used in the filter panel
function FilterGroup({ label, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={styles.filterGroupLabel}>{label}</div>
      {children}
    </div>
  );
}

// SVG funnel icon for the Filters button
function FilterIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: 6 }}>
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
    </svg>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = {
  page:     { padding: 32, height: '100vh', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' },
  header:   { marginBottom: 16 },
  title:    { fontSize: 26, fontWeight: 700, color: '#111827', margin: 0 },
  subtitle: { fontSize: 14, color: '#6b7280', margin: '4px 0 0' },

  toolbar:  { display: 'flex', gap: 10, marginBottom: 16, alignItems: 'center' },
  createBtn:{ padding: '8px 16px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  searchInput:{ flex: 1, padding: '8px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, outline: 'none' },
  filterBtn:{ padding: '8px 14px', background: '#fff', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', color: '#374151' },

  tabs:     { display: 'flex', gap: 4, marginBottom: 16, borderBottom: '1px solid #e5e7eb', paddingBottom: 0 },
  tab:      { padding: '8px 14px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: '#6b7280', borderBottom: '2px solid transparent', display: 'flex', alignItems: 'center', gap: 6 },
  tabActive:{ color: '#2563eb', borderBottom: '2px solid #2563eb', fontWeight: 500 },
  tabCount: { background: '#f3f4f6', color: '#374151', fontSize: 11, fontWeight: 600, padding: '1px 6px', borderRadius: 10 },

  body:     { display: 'flex', gap: 0, flex: 1, overflow: 'hidden' },

  divider:  { width: 5, cursor: 'col-resize', background: 'transparent', flexShrink: 0, borderRadius: 4, margin: '0 6px', transition: 'background 0.15s' },

  list:     { overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 },
  scenarioCard: { background: '#fff', borderRadius: 10, padding: '12px 14px', border: '1px solid #e5e7eb', cursor: 'pointer', transition: 'border-color 0.15s' },
  scenarioCardSelected: { border: '1.5px solid #2563eb', background: '#eff6ff' },
  cardTop:  { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 6 },
  cardTitle:{ fontSize: 13, fontWeight: 600, color: '#111827', lineHeight: 1.3 },
  cardMeta: { display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 6 },
  metaChip: { fontSize: 11, background: '#f3f4f6', color: '#374151', borderRadius: 4, padding: '1px 6px' },
  cardDate: { fontSize: 11, color: '#9ca3af' },

  badge:    { fontSize: 11, fontWeight: 500, padding: '2px 8px', borderRadius: 10, flexShrink: 0 },

  detail:   { flex: 1, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', padding: 24, overflowY: 'auto' },
  empty:    { color: '#9ca3af', fontSize: 14, textAlign: 'center', marginTop: 40 },
  detailHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  detailTitle:  { fontSize: 18, fontWeight: 700, color: '#111827', margin: 0 },
  sectionLabel: { fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 },
  prose:        { fontSize: 14, color: '#374151', lineHeight: 1.6, margin: '4px 0' },
  metaRow:  { display: 'flex', gap: 32, margin: '16px 0' },
  metaKey:  { fontSize: 11, color: '#9ca3af', marginBottom: 2 },
  metaVal:  { fontSize: 13, color: '#374151' },

  actions:        { display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8, paddingTop: 16, borderTop: '1px solid #e5e7eb' },
  actionPublish:  { padding: '8px 16px', background: '#d1fae5', color: '#065f46', border: '1px solid #6ee7b7', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  actionRegen:    { padding: '8px 16px', background: '#dbeafe', color: '#1e40af', border: '1px solid #93c5fd', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  actionEdit:     { padding: '8px 16px', background: '#e0e7ff', color: '#3730a3', border: '1px solid #a5b4fc', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  actionArchive:  { padding: '8px 16px', background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  actionRestore:  { padding: '8px 16px', background: '#d1fae5', color: '#065f46', border: '1px solid #6ee7b7', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' },
  actionDelete:   { padding: '8px 16px', background: '#fee2e2', color: '#b91c1c', border: '1px solid #fca5a5', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' },

  filterPanel:     { width: 220, background: '#fff', borderRadius: 12, border: '1px solid #e5e7eb', padding: 16, overflowY: 'auto', flexShrink: 0, marginLeft: 16 },
  filterHeader:    { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  closeBtn:        { background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: '#6b7280' },
  filterGroupLabel:{ fontSize: 12, fontWeight: 600, color: '#374151', marginBottom: 8 },
  filterLabel:     { display: 'flex', alignItems: 'center', fontSize: 13, color: '#374151', marginBottom: 6, cursor: 'pointer' },
  clearBtn:        { flex: 1, padding: '8px', background: '#fff', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 13, cursor: 'pointer' },
  applyBtn:        { flex: 1, padding: '8px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }
};
