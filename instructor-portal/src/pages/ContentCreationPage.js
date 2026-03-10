import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { scenariosApi } from '../api/scenarios';

// ─── Topic tree ───────────────────────────────────────────────────────────────
// Maps each predefined topic to its list of subtopics.
// Used to populate the Topic and Subtopic dropdowns in the form.
// Instructors can also type a free-text entry if their topic isn't listed.

const TOPIC_TREE = {
  'Network Security':    ['MAC layer attacks', 'IP attacks', 'Packet sniffing and spoofing',
                          'Transport layer attacks (TCP/UDP)', 'Firewall', 'IDS', 'SOAR',
                          'SIEM', 'VPN', 'DNS attacks', 'BGP attacks', 'Cloud security'],
  'Cryptography':        ['Secret-key encryption', 'Hashing', 'Public key cryptography',
                          'TLS', 'Blockchain'],
  'Web Security':        ['Basics', 'CSRF (cross-site request forgery)',
                          'CSS (cross-site scripting)', 'SQL injection',
                          'Clickjacking', 'Shellshock attack'],
  'Software Security':   ['Linux security basics', 'Buffer overflow attack', 'Race condition',
                          'Format string', 'Reverse shell'],
  'Cybersecurity Standards & Frameworks': ['SOC2', 'NIST', 'ISO27001',
                          'MITRE ATT&CK', 'Zero trust'],
};

const PREDEFINED_TOPICS = Object.keys(TOPIC_TREE);
const CUSTOM_OPT = '__custom__';

// ─── Constants ────────────────────────────────────────────────────────────────
// Dropdown option lists and informational tooltips for scenario types.

const DIFFICULTIES   = ['beginner', 'intermediate', 'advanced', 'expert'];
const SCENARIO_TYPES = ['ctf', 'quiz'];
const TASK_TYPES     = ['mcq', 'sql', 'conceptual'];
const LLM_PRESETS    = [
  { value: 'beginner-friendly', label: 'Beginner-Friendly' },
  { value: 'balanced',          label: 'Balanced' },
  { value: 'challenge',         label: 'Challenge' },
];
// Shown as an info box when the instructor selects a scenario type,
// so they understand what kind of content will be generated.
const TYPE_INFO = {
  ctf:  { title: 'About CTF (Capture The Flag)',
          desc:  'Hands-on hacking challenges where learners exploit vulnerabilities to capture a hidden flag.',
          example: 'Example: Exploit a SQL injection flaw to retrieve a hidden flag from a database.' },
  quiz: { title: 'About Quiz',
          desc:  'Knowledge-check questions in MCQ, SQL query, or conceptual answer format.',
          example: 'Example: MCQ on identifying XSS vectors, or a SQL query challenge.' },
};

// ─── TopicSubtopicSelector ───────────────────────────────────────────────────
// Two-level dropdown for topic and subtopic selection.
// The topic dropdown is always visible so the user can switch back to a predefined
// option at any time. Selecting "+ Add a new topic" reveals a text input below the
// dropdown for free-text entry. The subtopic follows the same pattern.
// When a custom topic is active, the subtopic is always a free-text input
// (since there are no predefined subtopics for unknown topics).

function TopicSubtopicSelector({ topic, subtopic, onChange }) {
  const isPredefinedTopic = PREDEFINED_TOPICS.includes(topic);
  const isCustomTopic     = topic !== '' && !isPredefinedTopic;

  // Local flags: whether the user has entered "custom" mode for topic/subtopic
  const [customTopicMode,    setCustomTopicMode]    = useState(isCustomTopic);
  const [customSubtopicMode, setCustomSubtopicMode] = useState(false);

  const subtopics = TOPIC_TREE[topic] || [];
  const isPredefinedSubtopic = subtopics.includes(subtopic);

  // Value shown in the topic dropdown
  const topicDropdownValue = isPredefinedTopic ? topic : customTopicMode ? CUSTOM_OPT : '';
  // Value shown in the subtopic dropdown
  const subtopicDropdownValue = isPredefinedSubtopic ? subtopic : customSubtopicMode ? CUSTOM_OPT : '';

  function handleTopicDropdownChange(val) {
    if (val === CUSTOM_OPT) {
      setCustomTopicMode(true);
      setCustomSubtopicMode(false);
      onChange('', '');
    } else {
      setCustomTopicMode(false);
      setCustomSubtopicMode(false);
      onChange(val, '');   // val may be '' (placeholder) or a predefined topic
    }
  }

  function handleSubtopicDropdownChange(val) {
    if (val === CUSTOM_OPT) {
      setCustomSubtopicMode(true);
      onChange(topic, '');
    } else {
      setCustomSubtopicMode(false);
      onChange(topic, val);
    }
  }

  return (
    <div style={S.row2}>
      {/* Topic */}
      <Field label="Topic *">
        {/* Dropdown is always visible — user can always switch back to a predefined topic */}
        <select
          style={S.select}
          value={topicDropdownValue}
          onChange={e => handleTopicDropdownChange(e.target.value)}
        >
          <option value="">Select a topic…</option>
          {PREDEFINED_TOPICS.map(t => <option key={t} value={t}>{t}</option>)}
          <option value={CUSTOM_OPT}>+ Add a new topic</option>
        </select>
        {/* Text input appears below the dropdown when in custom mode */}
        {customTopicMode && (
          <input
            style={{ ...S.input, marginTop: 6 }}
            value={topic}
            onChange={e => onChange(e.target.value, subtopic)}
            placeholder="Type a new topic…"
            autoFocus
          />
        )}
      </Field>

      {/* Subtopic */}
      <Field label="Subtopic">
        {customTopicMode ? (
          // Custom topic always gets a free-text subtopic
          <input
            style={S.input}
            value={subtopic}
            onChange={e => onChange(topic, e.target.value)}
            placeholder="Type a subtopic…"
          />
        ) : (
          <>
            <select
              style={S.select}
              value={subtopicDropdownValue}
              onChange={e => handleSubtopicDropdownChange(e.target.value)}
              disabled={!topic}
            >
              <option value="">{topic ? 'Select a subtopic…' : '— choose a topic first —'}</option>
              {subtopics.map(s => <option key={s} value={s}>{s}</option>)}
              {topic && <option value={CUSTOM_OPT}>+ Add a new subtopic</option>}
            </select>
            {customSubtopicMode && (
              <input
                style={{ ...S.input, marginTop: 6 }}
                value={subtopic}
                onChange={e => onChange(topic, e.target.value)}
                placeholder="Type a new subtopic…"
                autoFocus
              />
            )}
          </>
        )}
      </Field>
    </div>
  );
}

// ─── Shared sub-components ───────────────────────────────────────────────────

// Generic labeled form field wrapper — renders a label + any children below it
function Field({ label, children, style }) {
  return (
    <div style={{ marginBottom: 20, ...style }}>
      <label style={S.label}>{label}</label>
      {children}
    </div>
  );
}

// ─── Shared BasicInfoForm ────────────────────────────────────────────────────
// Reused by both SingleMode and BatchMode.
// Collects: topic/subtopic (via TopicSubtopicSelector), estimated time,
// optional title, and a dynamic list of learning objectives.

function BasicInfoForm({ info, onChange }) {
  function set(key, val) { onChange({ ...info, [key]: val }); }

  function handleTopicSubtopicChange(topic, subtopic) {
    onChange({ ...info, topic, subtopic });
  }

  return (
    <>
      <TopicSubtopicSelector
        topic={info.topic}
        subtopic={info.subtopic}
        onChange={handleTopicSubtopicChange}
      />

      <div style={S.row2}>
        <Field label="Estimated Time (minutes)">
          <input style={S.input} type="number" min="1" value={info.estimated_time}
            onChange={e => set('estimated_time', +e.target.value)} />
        </Field>
        <Field label="Title (optional)">
          <input style={S.input} value={info.title || ''}
            onChange={e => set('title', e.target.value)}
            placeholder="Auto-generated if blank" />
        </Field>
      </div>

      <Field label="Learning Outcomes *">
        {info.learning_objectives.map((obj, i) => (
          <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <input
              style={{ ...S.input, flex: 1 }}
              value={obj}
              onChange={e => {
                const arr = [...info.learning_objectives];
                arr[i] = e.target.value;
                set('learning_objectives', arr);
              }}
              placeholder={`Outcome ${i + 1}`}
            />
            {info.learning_objectives.length > 1 && (
              <button style={S.removeBtn}
                onClick={() => set('learning_objectives',
                  info.learning_objectives.filter((_, j) => j !== i))}>
                ✕
              </button>
            )}
          </div>
        ))}
        <button style={S.linkBtn}
          onClick={() => set('learning_objectives', [...info.learning_objectives, ''])}>
          + Add outcome
        </button>
      </Field>
    </>
  );
}

// ─── LLM Settings accordion ──────────────────────────────────────────────────
// Collapsed by default to keep the form clean.
// When expanded, lets the instructor choose a generation style preset
// and add free-text custom instructions sent directly to the LLM prompt.

function LLMSettings({ show, onToggle, preset, onPreset, customInstr, onCustomInstr }) {
  return (
    <>
      <div style={S.accordion} onClick={onToggle}>
        <span>⚙ Advanced LLM Settings (Optional)</span>
        <span style={{ fontSize: 12, color: '#9ca3af', flex: 1, marginLeft: 8 }}>
          Customize how AI generates training content
        </span>
        <span>{show ? '▲' : '▼'}</span>
      </div>
      {show && (
        <div style={S.accordionBody}>
          <Field label="Preset">
            <select style={S.select} value={preset} onChange={e => onPreset(e.target.value)}>
              {LLM_PRESETS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </Field>
        </div>
      )}
      <Field label="Custom Instructions for LLM">
        <textarea style={S.textarea} rows={4}
          value={customInstr}
          onChange={e => onCustomInstr(e.target.value)}
          placeholder="Any specific requirements or constraints for content generation…" />
      </Field>
    </>
  );
}

// ─── Prompt preview builder ──────────────────────────────────────────────────
// Constructs a human-readable approximation of the prompt that will be sent to
// the LLM, based on the current form state. Returns null if the topic is empty
// (the one field required before any meaningful prompt can be shown).

function buildPromptPreview(form, preset, showLLM) {
  const { scenario_type, task_type, basic_info, custom_instructions } = form;
  const { topic, subtopic, difficulty, estimated_time, learning_objectives } = basic_info;

  if (!topic) return null;

  const lines = [];
  lines.push(`Generate a ${difficulty} ${scenario_type.toUpperCase()} cybersecurity training scenario.`);
  lines.push('');
  lines.push(`Topic: ${topic}`);
  if (subtopic) lines.push(`Subtopic: ${subtopic}`);
  if (scenario_type === 'quiz') lines.push(`Task Type: ${task_type.toUpperCase()}`);
  lines.push(`Estimated Time: ${estimated_time} minutes`);

  const objectives = learning_objectives.filter(o => o.trim());
  if (objectives.length > 0) {
    lines.push('');
    lines.push('Learning Outcomes:');
    objectives.forEach(o => lines.push(`  - ${o}`));
  }

  if (showLLM && preset) {
    lines.push('');
    const PRESET_DESC = {
      'beginner-friendly': 'Style: Beginner-Friendly — clear explanations, guided hints, lenient assessment.',
      'balanced':          'Style: Balanced — moderate challenge, standard hints, moderate assessment.',
      'challenge':         'Style: Challenge — minimal hints, strict assessment, expert-level content.',
    };
    lines.push(PRESET_DESC[preset] || `Style: ${preset}`);
  }

  if (custom_instructions?.trim()) {
    lines.push('');
    lines.push('Additional Instructions:');
    lines.push(custom_instructions.trim());
  }

  return lines.join('\n');
}

// ─── Single mode ─────────────────────────────────────────────────────────────
// Used for creating or editing one scenario at a time (CTF or Quiz).
// Two submission paths:
//   "Save as Draft"   → POST /scenarios  (generate: false) — stores params, no LLM call
//   "Generate Content" → POST /scenarios (generate: true)  — stores params + calls LLM immediately
// In edit mode (/scenarios/:id/edit), the form pre-fills from the existing scenario.
// Accepts an optional templateToApply prop; when set, the form fields are populated
// from the template's scenario_params.

// Check required fields and return a list of human-readable missing field names.
// Returns an empty array if everything is filled.
function validateForm(form) {
  const missing = [];
  if (!form.basic_info.topic?.trim())
    missing.push('Topic *');
  const objectives = form.basic_info.learning_objectives.filter(o => o.trim());
  if (objectives.length === 0)
    missing.push('Learning Outcomes * (at least one)');
  return missing;
}

function SingleMode({ templateToApply }) {
  const navigate = useNavigate();
  const { id }   = useParams();
  const isEdit   = !!id;

  const [form, setForm] = useState({
    scenario_type: 'quiz', task_type: 'mcq',
    basic_info: { title: '', topic: '', subtopic: '', difficulty: 'beginner',
                  estimated_time: 20, learning_objectives: [''] },
    custom_instructions: ''
  });
  const [showLLM,   setShowLLM]   = useState(false);
  const [preset,    setPreset]    = useState('balanced');
  const [status,    setStatus]    = useState('draft'); // tracks the existing scenario's status in edit mode

  // Apply template when selected from the Load Template modal
  useEffect(() => {
    if (!templateToApply) return;
    const p = templateToApply.scenario_params || {};
    setForm(f => ({
      ...f,
      scenario_type: p.scenario_type || f.scenario_type,
      task_type:     p.task_type     || f.task_type,
      basic_info: {
        ...f.basic_info,
        topic:               p.topic               || '',
        subtopic:            p.subtopic            || '',
        difficulty:          p.difficulty          || 'beginner',
        estimated_time:      p.estimated_time      || 20,
        learning_objectives: p.learning_objectives?.length ? p.learning_objectives : [''],
      },
      custom_instructions: templateToApply.custom_instructions || '',
    }));
    if (p.llm_config?.preset) { setShowLLM(true); setPreset(p.llm_config.preset); }
  }, [templateToApply]);
  const [loading,   setLoading]   = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [error,     setError]     = useState('');
  const [validationErrors, setValidationErrors] = useState([]); // shown in popup when required fields are missing
  const [showTplForm, setShowTplForm] = useState(false);
  const [tplName,   setTplName]   = useState('');
  const [tplDesc,   setTplDesc]   = useState('');
  const [tplSaving, setTplSaving] = useState(false);
  const [tplOk,     setTplOk]     = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    scenariosApi.get(id)
      .then(sc => {
        setStatus(sc.metadata?.status || 'draft');
        setForm({
          scenario_type: sc.scenario_type, task_type: sc.task_type || 'mcq',
          basic_info: sc.basic_info, custom_instructions: sc.custom_instructions || ''
        });
      })
      .catch(() => navigate('/scenarios'));
  }, [id, isEdit, navigate]);

  function set(key, val) { setForm(f => ({ ...f, [key]: val })); }

  function payload(generate) {
    return {
      scenario_type: form.scenario_type,
      ...(form.scenario_type === 'quiz' && { task_type: form.task_type }),
      basic_info: {
        ...form.basic_info,
        learning_objectives: form.basic_info.learning_objectives.filter(o => o.trim()),
        title: form.basic_info.title || `${form.basic_info.topic} — ${form.scenario_type.toUpperCase()}`
      },
      llm_config: showLLM ? { preset } : null,
      custom_instructions: form.custom_instructions,
      generate
    };
  }

  async function handleSave() {
    const missing = validateForm(form);
    if (missing.length) { setValidationErrors(missing); return; }
    setSaving(true); setError('');
    try {
      if (isEdit) await scenariosApi.update(id, payload(false));
      else        await scenariosApi.create(payload(false));
      navigate('/scenarios');
    } catch (e) { setError(e.message); }
    setSaving(false);
  }

  async function handleGenerate() {
    const missing = validateForm(form);
    if (missing.length) { setValidationErrors(missing); return; }
    setLoading(true); setError('');
    try {
      if (isEdit) {
        const res = await scenariosApi.update(id, payload(false));
        // Published edits create a new scenario with a new ID (isNewVersion: true).
        // Use the returned ID so we regenerate the new version, not the original.
        const effectiveId = res.isNewVersion ? res.scenario.scenario_id : id;
        // draft → generate; pending_review (or new version) → regenerate
        if (status === 'draft') await scenariosApi.generate(effectiveId);
        else                    await scenariosApi.regenerate(effectiveId);
      } else {
        await scenariosApi.create(payload(true));
      }
      navigate('/scenarios');
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  async function handleSaveTemplate() {
    if (!tplName.trim()) return;
    setTplSaving(true);
    try {
      await scenariosApi.createTemplate({
        template_info: { name: tplName.trim(), description: tplDesc.trim() },
        scenario_params: {
          topic:               form.basic_info.topic,
          subtopic:            form.basic_info.subtopic,
          difficulty:          form.basic_info.difficulty,
          scenario_type:       form.scenario_type,
          estimated_time:      form.basic_info.estimated_time,
          learning_objectives: form.basic_info.learning_objectives.filter(o => o.trim()),
          llm_config:          showLLM ? { preset } : undefined,
        },
        custom_instructions: form.custom_instructions,
      });
      setTplOk(true);
      setTimeout(() => { setShowTplForm(false); setTplOk(false); setTplName(''); setTplDesc(''); }, 1500);
    } catch (e) { setError(e.message); }
    setTplSaving(false);
  }

  const typeInfo = TYPE_INFO[form.scenario_type];

  return (
    <div style={S.formCard}>
      {/* ── Validation error popup ── */}
      {validationErrors.length > 0 && (
        <div style={S.modalOverlayInner} onClick={() => setValidationErrors([])}>
          <div style={S.validationModal} onClick={e => e.stopPropagation()}>
            <div style={S.validationTitle}>⚠ Please fill in the required fields</div>
            <ul style={S.validationList}>
              {validationErrors.map((msg, i) => <li key={i}>{msg}</li>)}
            </ul>
            <button style={S.validationOk} onClick={() => setValidationErrors([])}>OK</button>
          </div>
        </div>
      )}
      {error && <div style={S.error}>{error}</div>}

      <div style={S.row3}>
        <Field label="Scenario Type">
          <select style={S.select} value={form.scenario_type}
            onChange={e => set('scenario_type', e.target.value)}>
            {SCENARIO_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
          </select>
        </Field>
        {form.scenario_type === 'quiz' && (
          <Field label="Task Type *">
            <select style={S.select} value={form.task_type}
              onChange={e => set('task_type', e.target.value)}>
              {TASK_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
            </select>
          </Field>
        )}
        <Field label="Difficulty Level *">
          <select style={S.select} value={form.basic_info.difficulty}
            onChange={e => set('basic_info', { ...form.basic_info, difficulty: e.target.value })}>
            {DIFFICULTIES.map(d => <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>)}
          </select>
        </Field>
      </div>

      {typeInfo && (
        <div style={S.infoBox}>
          <div style={S.infoTitle}>ℹ {typeInfo.title}</div>
          <div style={S.infoDesc}>{typeInfo.desc}</div>
          <div style={S.infoExample}>{typeInfo.example}</div>
        </div>
      )}

      <BasicInfoForm info={form.basic_info} onChange={v => set('basic_info', v)} />

      <LLMSettings
        show={showLLM} onToggle={() => setShowLLM(v => !v)}
        preset={preset} onPreset={setPreset}
        customInstr={form.custom_instructions}
        onCustomInstr={v => set('custom_instructions', v)}
      />

      <div style={S.btnRow}>
        <button style={S.generateBtn} onClick={handleGenerate} disabled={loading || saving}>
          {loading ? 'Generating…' : status === 'draft' ? '✦ Generate Content' : '✦ Regenerate Content'}
        </button>
        <button style={S.outlineBtn} onClick={handleSave} disabled={loading || saving}>
          {saving ? 'Saving…' : '☐ Save as Draft'}
        </button>
        <button style={{ ...S.outlineBtn, marginLeft: 'auto' }}
          onClick={() => { setShowTplForm(v => !v); setTplOk(false); }}
          disabled={loading || saving}>
          ☆ Save as Template
        </button>
      </div>

      {/* Inline template-save form */}
      {showTplForm && (
        <div style={S.tplForm}>
          {tplOk ? (
            <div style={{ color: '#10b981', fontSize: 13, fontWeight: 500 }}>✓ Template saved!</div>
          ) : (
            <>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#374151', marginBottom: 10 }}>
                Save current settings as a template
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input
                  style={{ ...S.input, flex: 1 }}
                  placeholder="Template name *"
                  value={tplName}
                  onChange={e => setTplName(e.target.value)}
                  autoFocus
                />
              </div>
              <input
                style={{ ...S.input, marginBottom: 10 }}
                placeholder="Description (optional)"
                value={tplDesc}
                onChange={e => setTplDesc(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  style={{ ...S.generateBtn, padding: '8px 16px', fontSize: 13 }}
                  onClick={handleSaveTemplate}
                  disabled={tplSaving || !tplName.trim()}
                >
                  {tplSaving ? 'Saving…' : 'Save'}
                </button>
                <button style={{ ...S.outlineBtn, padding: '8px 16px', fontSize: 13 }}
                  onClick={() => { setShowTplForm(false); setTplName(''); setTplDesc(''); }}>
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Prompt preview (updates in real time as form fields change) ── */}
      <div style={S.previewCard}>
        <h3 style={S.previewTitle}>Generated Prompt Preview</h3>
        {buildPromptPreview(form, preset, showLLM) ? (
          <pre style={S.previewBox}>{buildPromptPreview(form, preset, showLLM)}</pre>
        ) : (
          <div style={S.previewBox}>Fill in a Topic to see the prompt preview…</div>
        )}
      </div>
    </div>
  );
}

// ─── Batch mode ───────────────────────────────────────────────────────────────
// Quiz-only. Lets instructors queue multiple generation rows in one submission.
// Each row specifies task_type, difficulty, and a count (how many questions to generate).
// Before sending to the backend, rows are expanded client-side:
//   e.g. { task_type: 'mcq', difficulty: 'beginner', count: 3 }
//   → three separate items in the items[] array sent to POST /scenarios/batch
// The backend enforces a hard limit of 20 total items per batch request.
// All rows share the same topic, subtopic, learning objectives, and LLM settings.

const DEFAULT_ITEM = () => ({ task_type: 'mcq', difficulty: 'beginner', count: 1, title: '', custom_instructions: '' });

function BatchMode() {
  const navigate = useNavigate();
  const [shared, setShared] = useState({
    topic: '', subtopic: '', estimated_time: 20, learning_objectives: [''], title: ''
  });
  const [items,     setItems]   = useState([DEFAULT_ITEM()]);
  const [showLLM,   setShowLLM] = useState(false);
  const [preset,    setPreset]  = useState('balanced');
  const [customInstr, setCustom] = useState('');
  const [loading,   setLoading] = useState(false);
  const [results,   setResults] = useState(null);
  const [error,     setError]   = useState('');

  function addItem()    { setItems(it => [...it, DEFAULT_ITEM()]); }
  function removeItem(i){ setItems(it => it.filter((_, j) => j !== i)); }
  function setItem(i, key, val) {
    setItems(it => it.map((item, j) => j === i ? { ...item, [key]: val } : item));
  }

  const totalCount = items.reduce((s, it) => s + (it.count || 1), 0);

  // Expand items by count before sending to backend
  function expandItems() {
    return items.flatMap(item =>
      Array.from({ length: item.count || 1 }, (_, idx) => ({
        task_type:  item.task_type,
        difficulty: item.difficulty,
        ...(item.title && { title: item.count > 1 ? `${item.title} (${idx + 1})` : item.title }),
        ...(item.custom_instructions && { custom_instructions: item.custom_instructions })
      }))
    );
  }

  async function handleBatch() {
    if (totalCount > 20) {
      setError('Total count exceeds 20. Please reduce the number of questions.');
      return;
    }
    setLoading(true); setError(''); setResults(null);
    try {
      const res = await scenariosApi.batch({
        scenario_type: 'quiz',
        basic_info: {
          ...shared,
          learning_objectives: shared.learning_objectives.filter(o => o.trim()),
          title: shared.title || shared.topic
        },
        llm_config:          showLLM ? { preset } : null,
        custom_instructions: customInstr,
        items:               expandItems()
      });
      setResults(res);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  if (results) {
    return (
      <div style={S.formCard}>
        <h3 style={{ margin: '0 0 16px', fontSize: 16, color: '#111827' }}>
          Batch Complete — {results.created.length}/{results.total} generated
        </h3>
        {results.failed.length > 0 && (
          <div style={{ ...S.error, marginBottom: 16 }}>
            {results.failed.length} item(s) failed:&nbsp;
            {results.failed.map(f => `[${f.index}] ${f.task_type}/${f.difficulty}: ${f.error}`).join(' | ')}
          </div>
        )}
        <div style={{ marginBottom: 16 }}>
          {results.created.map(sc => (
            <div key={sc.scenario_id} style={S.resultRow}>
              <span style={{ fontSize: 13, color: '#111827', flex: 1 }}>{sc.basic_info?.title}</span>
              <span style={{ ...S.badge, background: '#d1fae5', color: '#065f46', marginRight: 8 }}>
                pending review
              </span>
              <span style={{ fontSize: 12, color: '#6b7280' }}>{sc.task_type} · {sc.basic_info?.difficulty}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button style={S.generateBtn} onClick={() => navigate('/scenarios')}>
            Go to Review Queue
          </button>
          <button style={S.outlineBtn} onClick={() => { setResults(null); setItems([DEFAULT_ITEM()]); }}>
            Generate More
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={S.formCard}>
      {error && <div style={S.error}>{error}</div>}

      {/* Quiz-only notice */}
      <div style={{ ...S.infoBox, marginBottom: 20 }}>
        <span style={S.infoTitle}>ℹ Quiz only</span>
        <span style={{ ...S.infoDesc, marginLeft: 8 }}>
          Batch generation is available for Quiz scenarios. All questions share the same topic and base settings.
        </span>
      </div>

      {/* Shared settings */}
      <div style={{ marginBottom: 4 }}>
        <div style={S.sectionLabel}>Shared Settings</div>
      </div>

      <BasicInfoForm info={shared} onChange={setShared} />

      <LLMSettings
        show={showLLM} onToggle={() => setShowLLM(v => !v)}
        preset={preset} onPreset={setPreset}
        customInstr={customInstr} onCustomInstr={setCustom}
      />

      {/* Items table */}
      <div style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 10 }}>
          <div style={S.sectionLabel}>Questions to Generate</div>
          <span style={styles.totalBadge}>
            Total: {totalCount} {totalCount > 20 && <span style={{ color: '#ef4444' }}>(max 20)</span>}
          </span>
        </div>

        {/* Header row */}
        <div style={S.itemHeader}>
          <span style={{ flex: '0 0 28px' }}>#</span>
          <span style={{ flex: '0 0 110px' }}>Task Type</span>
          <span style={{ flex: '0 0 130px' }}>Difficulty</span>
          <span style={{ flex: '0 0 80px' }}>Count</span>
          <span style={{ flex: 1 }}>Custom Title (optional)</span>
          <span style={{ flex: '0 0 32px' }} />
        </div>

        {items.map((item, i) => (
          <div key={i} style={S.itemRow}>
            <span style={{ flex: '0 0 28px', fontSize: 13, color: '#9ca3af' }}>{i + 1}</span>

            <div style={{ flex: '0 0 110px' }}>
              <select style={S.selectSm} value={item.task_type}
                onChange={e => setItem(i, 'task_type', e.target.value)}>
                {TASK_TYPES.map(t => <option key={t} value={t}>{t.toUpperCase()}</option>)}
              </select>
            </div>

            <div style={{ flex: '0 0 130px' }}>
              <select style={S.selectSm} value={item.difficulty}
                onChange={e => setItem(i, 'difficulty', e.target.value)}>
                {DIFFICULTIES.map(d => (
                  <option key={d} value={d}>{d.charAt(0).toUpperCase() + d.slice(1)}</option>
                ))}
              </select>
            </div>

            <div style={{ flex: '0 0 80px' }}>
              <input
                style={{ ...S.selectSm, width: '100%', textAlign: 'center' }}
                type="number" min="1" max="20"
                value={item.count}
                onChange={e => setItem(i, 'count', Math.max(1, +e.target.value))}
              />
            </div>

            <div style={{ flex: 1 }}>
              <input style={{ ...S.inputSm, width: '100%' }}
                value={item.title}
                onChange={e => setItem(i, 'title', e.target.value)}
                placeholder="Auto-generated" />
            </div>

            <button
              style={{ flex: '0 0 32px', ...S.removeBtn }}
              onClick={() => removeItem(i)}
              disabled={items.length === 1}
            >✕</button>
          </div>
        ))}

        <button style={{ ...S.linkBtn, marginTop: 8 }} onClick={addItem}>
          + Add row
        </button>
      </div>

      <div style={S.btnRow}>
        <button
          style={{ ...S.generateBtn, ...(totalCount > 20 ? { opacity: 0.5 } : {}) }}
          onClick={handleBatch}
          disabled={loading || totalCount > 20}
        >
          {loading ? `Generating ${totalCount} questions…` : `✦ Generate ${totalCount} Question${totalCount > 1 ? 's' : ''}`}
        </button>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
// Top-level page component. Handles:
//   - Mode tabs (Single / Batch) — hidden in edit mode since batch doesn't apply
//   - "Load Template" button → opens a modal listing saved templates;
//     clicking a template closes the modal and passes it to SingleMode via appliedTpl
//   - "☆ Save as Template" button (inside SingleMode) → inline form → POST /templates
// Route: /scenarios/new  (create)  |  /scenarios/:id/edit  (edit)

export default function ContentCreationPage() {
  const navigate = useNavigate();
  const { id }   = useParams();
  const isEdit   = !!id;
  const [mode, setMode]             = useState('single');
  const [showTpl, setShowTpl]       = useState(false);
  const [templates, setTemplates]   = useState([]);
  const [tplLoading, setTplLoading] = useState(false);
  const [appliedTpl, setAppliedTpl] = useState(null);

  function fetchTemplates() {
    setTplLoading(true);
    scenariosApi.listTemplates()
      .then(d => setTemplates(d.templates || []))
      .catch(() => {})
      .finally(() => setTplLoading(false));
  }

  function handleSelectTemplate(t) {
    setAppliedTpl(t);
    setShowTpl(false);
    setMode('single');
  }

  return (
    <div style={S.page}>
      <button style={S.backBtn} onClick={() => navigate('/scenarios')}>
        ✕  Back to Scenarios
      </button>

      <div style={S.headerRow}>
        <div>
          <h1 style={S.title}>Content Creation</h1>
          <p style={S.subtitle}>Define parameters to generate LLM-assisted training content</p>
        </div>
        {!isEdit && (
          <button style={S.outlineBtn} onClick={() => { setShowTpl(true); fetchTemplates(); }}>
            ☰ Load Template
          </button>
        )}
      </div>

      {/* Template picker modal */}
      {showTpl && (
        <div style={S.modalOverlay} onClick={() => setShowTpl(false)}>
          <div style={S.modalBox} onClick={e => e.stopPropagation()}>
            <div style={S.modalHeader}>
              <span style={{ fontWeight: 600, fontSize: 15 }}>Load Template</span>
              <button style={S.modalClose} onClick={() => setShowTpl(false)}>✕</button>
            </div>
            <div style={S.modalBody}>
              {tplLoading && <div style={S.templateEmpty}>Loading…</div>}
              {!tplLoading && templates.length === 0 && (
                <div style={S.templateEmpty}>No saved templates yet</div>
              )}
              {!tplLoading && templates.map(t => (
                <button key={t.template_id} style={S.templateItem}
                  onClick={() => handleSelectTemplate(t)}>
                  <div style={S.templateName}>{t.template_info?.name}</div>
                  {t.template_info?.description && (
                    <div style={S.templateDesc}>{t.template_info.description}</div>
                  )}
                  <div style={S.templateMeta}>
                    {t.scenario_params?.scenario_type?.toUpperCase()}
                    {t.scenario_params?.topic && ` · ${t.scenario_params.topic}`}
                    {t.scenario_params?.difficulty && ` · ${t.scenario_params.difficulty}`}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {!isEdit && (
        <div style={S.modeTabs}>
          <button
            style={{ ...S.modeTab, ...(mode === 'single' ? S.modeTabActive : {}) }}
            onClick={() => setMode('single')}
          >Single Scenario</button>
          <button
            style={{ ...S.modeTab, ...(mode === 'batch' ? S.modeTabActive : {}) }}
            onClick={() => setMode('batch')}
          >
            Batch (Quiz)
            <span style={S.modeBadge}>QUIZ ONLY</span>
          </button>
        </div>
      )}

      {mode === 'single' || isEdit ? <SingleMode templateToApply={appliedTpl} /> : <BatchMode />}
    </div>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = {
  totalBadge: { fontSize: 12, color: '#374151', background: '#f3f4f6', padding: '2px 10px', borderRadius: 10 }
};

const S = {
  page:      { padding: '24px 32px', maxWidth: 900, boxSizing: 'border-box' },
  backBtn:   { background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: '#6b7280', marginBottom: 16, padding: 0 },
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  title:     { fontSize: 26, fontWeight: 700, color: '#111827', margin: 0 },
  subtitle:  { fontSize: 14, color: '#6b7280', margin: '4px 0 0' },

  modeTabs:      { display: 'flex', gap: 4, marginBottom: 16 },
  modeTab:       { padding: '8px 18px', background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, cursor: 'pointer', color: '#6b7280', display: 'flex', alignItems: 'center', gap: 6 },
  modeTabActive: { background: '#eff6ff', border: '1.5px solid #2563eb', color: '#2563eb', fontWeight: 600 },
  modeBadge:     { background: '#dbeafe', color: '#1d4ed8', fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 8 },

  modalOverlay:  { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  modalBox:      { background: '#fff', borderRadius: 14, width: 480, maxWidth: '90vw', maxHeight: '70vh', display: 'flex', flexDirection: 'column', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' },
  modalHeader:   { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid #e5e7eb' },
  modalClose:    { background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', color: '#9ca3af', lineHeight: 1 },
  modalBody:     { overflowY: 'auto', flex: 1 },

  templateList:  { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 10, marginBottom: 16, overflow: 'hidden', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' },
  templateEmpty: { padding: 24, fontSize: 13, color: '#9ca3af', textAlign: 'center' },
  templateItem:  { display: 'block', width: '100%', padding: '14px 20px', background: 'none', border: 'none', borderBottom: '1px solid #f3f4f6', cursor: 'pointer', textAlign: 'left' },
  templateName:  { fontSize: 14, fontWeight: 600, color: '#111827' },
  templateDesc:  { fontSize: 12, color: '#6b7280', marginTop: 2 },
  templateMeta:  { fontSize: 11, color: '#9ca3af', marginTop: 4 },

  formCard: { background: '#fff', borderRadius: 12, padding: 28, border: '1px solid #e5e7eb', marginBottom: 20 },
  error:    { background: '#fef2f2', color: '#dc2626', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13 },

  row2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  row3: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16, marginBottom: 0 },

  label:   { display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6 },
  input:   { width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', color: '#111827' },
  select:  { width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, outline: 'none', background: '#fff', boxSizing: 'border-box' },
  textarea:{ width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit', color: '#374151' },
  smallBtn:{ padding: '8px 10px', background: '#f3f4f6', border: '1px solid #e5e7eb', borderRadius: 6, cursor: 'pointer', fontSize: 12, color: '#6b7280' },

  selectSm:{ padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 13, outline: 'none', background: '#fff', width: '100%' },
  inputSm: { padding: '6px 10px', border: '1px solid #d1d5db', borderRadius: 6, fontSize: 13, outline: 'none', boxSizing: 'border-box' },

  infoBox:    { background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '12px 16px', marginBottom: 20 },
  infoTitle:  { fontSize: 13, fontWeight: 600, color: '#1d4ed8' },
  infoDesc:   { fontSize: 13, color: '#1e40af', marginTop: 4 },
  infoExample:{ fontSize: 12, color: '#3b82f6', fontStyle: 'italic', marginTop: 4 },

  sectionLabel: { fontSize: 12, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 },

  accordion:    { display: 'flex', alignItems: 'center', padding: '12px 0', borderTop: '1px solid #e5e7eb', cursor: 'pointer', fontSize: 14, color: '#374151', userSelect: 'none' },
  accordionBody:{ paddingTop: 12, paddingBottom: 4 },

  linkBtn:   { background: 'none', border: 'none', color: '#2563eb', fontSize: 13, cursor: 'pointer', padding: 0 },
  removeBtn: { background: 'none', border: '1px solid #e5e7eb', color: '#9ca3af', borderRadius: 6, cursor: 'pointer', padding: '2px 8px', fontSize: 12 },

  itemHeader:{ display: 'flex', gap: 8, padding: '6px 0', fontSize: 11, fontWeight: 600, color: '#9ca3af', borderBottom: '1px solid #e5e7eb', marginBottom: 4 },
  itemRow:   { display: 'flex', gap: 8, alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #f9fafb' },
  resultRow: { display: 'flex', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #f3f4f6', gap: 8 },
  badge:     { fontSize: 11, fontWeight: 500, padding: '2px 8px', borderRadius: 10 },

  btnRow:      { display: 'flex', gap: 10, marginTop: 20, paddingTop: 20, borderTop: '1px solid #e5e7eb' },
  generateBtn: { padding: '10px 20px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  outlineBtn:  { padding: '10px 20px', background: '#fff', color: '#374151', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, cursor: 'pointer' },

  tplForm:     { background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 10, padding: '16px 20px', marginTop: 12 },

  previewCard: { background: '#fff', borderRadius: 12, padding: 24, border: '1px solid #e5e7eb' },
  previewTitle:{ fontSize: 15, fontWeight: 600, color: '#374151', margin: '0 0 12px' },
  previewBox:  { background: '#f9fafb', borderRadius: 8, padding: '14px 16px', fontSize: 13, color: '#374151', lineHeight: 1.7, minHeight: 56, whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'inherit', margin: 0 },

  // Validation error popup (rendered inside the form card, centered over the page)
  modalOverlayInner: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  validationModal:   { background: '#fff', borderRadius: 14, padding: '28px 32px', width: 360, maxWidth: '90vw', boxShadow: '0 20px 60px rgba(0,0,0,0.18)' },
  validationTitle:   { fontSize: 15, fontWeight: 600, color: '#92400e', marginBottom: 14 },
  validationList:    { margin: '0 0 20px 0', paddingLeft: 20, fontSize: 14, color: '#374151', lineHeight: 2 },
  validationOk:      { width: '100%', padding: '10px 0', background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer' },
};
