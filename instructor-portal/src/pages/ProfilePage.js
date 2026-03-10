import { useState, useEffect } from 'react';
import { authApi } from '../api/auth';

// ─── ProfilePage ──────────────────────────────────────────────────────────────
// Lets the logged-in instructor view and update their profile information.
// Two independent sections:
//   1. Profile Info  — edit display name and email; saves via PUT /instructor/me
//   2. Change Password — requires current password + new password confirmation

export default function ProfilePage() {
  const [profile, setProfile]   = useState({ name: '', email: '', username: '' });
  const [infoMsg, setInfoMsg]   = useState('');
  const [infoErr, setInfoErr]   = useState('');
  const [infoSaving, setInfoSaving] = useState(false);

  const [pwForm, setPwForm]     = useState({ current: '', next: '', confirm: '' });
  const [pwMsg, setPwMsg]       = useState('');
  const [pwErr, setPwErr]       = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  // Load current profile from localStorage (populated at login) and refresh from API
  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('instructor') || '{}');
    setProfile({ name: stored.name || '', email: stored.email || '', username: stored.username || '' });

    authApi.getMe()
      .then(d => {
        setProfile({ name: d.instructor.name, email: d.instructor.email, username: d.instructor.username });
        // Keep localStorage in sync
        localStorage.setItem('instructor', JSON.stringify(d.instructor));
      })
      .catch(() => {}); // fall back to localStorage values
  }, []);

  async function handleSaveInfo(e) {
    e.preventDefault();
    setInfoSaving(true); setInfoMsg(''); setInfoErr('');
    try {
      const d = await authApi.updateMe({ name: profile.name, email: profile.email });
      setProfile(p => ({ ...p, name: d.instructor.name, email: d.instructor.email }));
      // Update localStorage so Sidebar shows the new name without re-login
      const stored = JSON.parse(localStorage.getItem('instructor') || '{}');
      localStorage.setItem('instructor', JSON.stringify({ ...stored, name: d.instructor.name, email: d.instructor.email }));
      setInfoMsg('Profile updated.');
    } catch (err) { setInfoErr(err.message); }
    setInfoSaving(false);
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    if (pwForm.next !== pwForm.confirm) { setPwErr('New passwords do not match.'); return; }
    if (pwForm.next.length < 6)        { setPwErr('New password must be at least 6 characters.'); return; }
    setPwSaving(true); setPwMsg(''); setPwErr('');
    try {
      await authApi.updatePassword({ current_password: pwForm.current, new_password: pwForm.next });
      setPwMsg('Password changed successfully.');
      setPwForm({ current: '', next: '', confirm: '' });
    } catch (err) { setPwErr(err.message); }
    setPwSaving(false);
  }

  return (
    <div style={S.page}>
      <div style={S.header}>
        <h1 style={S.title}>Profile</h1>
        <p style={S.subtitle}>Manage your account information and password</p>
      </div>

      {/* ── Avatar + username banner ── */}
      <div style={S.banner}>
        <div style={S.bigAvatar}>
          {profile.name ? profile.name[0].toUpperCase() : 'I'}
        </div>
        <div>
          <div style={S.bannerName}>{profile.name || '—'}</div>
          <div style={S.bannerUsername}>@{profile.username}</div>
        </div>
      </div>

      {/* ── Profile info card ── */}
      <div style={S.card}>
        <h2 style={S.cardTitle}>Profile Information</h2>
        {infoMsg && <div style={S.success}>{infoMsg}</div>}
        {infoErr && <div style={S.error}>{infoErr}</div>}
        <form onSubmit={handleSaveInfo}>
          <div style={S.row2}>
            <div style={S.field}>
              <label style={S.label}>Username</label>
              {/* Username is not editable — shown as read-only */}
              <input style={{ ...S.input, background: '#f9fafb', color: '#9ca3af' }}
                value={profile.username} readOnly />
            </div>
            <div style={S.field}>
              <label style={S.label}>Display Name</label>
              <input style={S.input}
                value={profile.name}
                onChange={e => setProfile(p => ({ ...p, name: e.target.value }))}
                placeholder="Your name" />
            </div>
          </div>
          <div style={S.field}>
            <label style={S.label}>Email</label>
            <input style={S.input} type="email"
              value={profile.email}
              onChange={e => setProfile(p => ({ ...p, email: e.target.value }))}
              placeholder="your@email.com" />
          </div>
          <div style={S.btnRow}>
            <button style={S.saveBtn} type="submit" disabled={infoSaving}>
              {infoSaving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      {/* ── Change password card ── */}
      <div style={S.card}>
        <h2 style={S.cardTitle}>Change Password</h2>
        {pwMsg && <div style={S.success}>{pwMsg}</div>}
        {pwErr && <div style={S.error}>{pwErr}</div>}
        <form onSubmit={handleChangePassword}>
          <div style={S.field}>
            <label style={S.label}>Current Password</label>
            <input style={S.input} type="password"
              value={pwForm.current}
              onChange={e => setPwForm(p => ({ ...p, current: e.target.value }))}
              placeholder="••••••••" />
          </div>
          <div style={S.row2}>
            <div style={S.field}>
              <label style={S.label}>New Password</label>
              <input style={S.input} type="password"
                value={pwForm.next}
                onChange={e => setPwForm(p => ({ ...p, next: e.target.value }))}
                placeholder="Min. 6 characters" />
            </div>
            <div style={S.field}>
              <label style={S.label}>Confirm New Password</label>
              <input style={S.input} type="password"
                value={pwForm.confirm}
                onChange={e => setPwForm(p => ({ ...p, confirm: e.target.value }))}
                placeholder="••••••••" />
            </div>
          </div>
          <div style={S.btnRow}>
            <button style={S.saveBtn} type="submit" disabled={pwSaving}>
              {pwSaving ? 'Saving…' : 'Change Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const S = {
  page:     { padding: 32, maxWidth: 700 },
  header:   { marginBottom: 24 },
  title:    { fontSize: 26, fontWeight: 700, color: '#111827', margin: 0 },
  subtitle: { fontSize: 14, color: '#6b7280', margin: '4px 0 0' },

  banner:       { display: 'flex', alignItems: 'center', gap: 16, background: '#fff', borderRadius: 12, padding: '20px 24px', border: '1px solid #e5e7eb', marginBottom: 20 },
  bigAvatar:    { width: 56, height: 56, borderRadius: '50%', background: '#2563eb', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700, flexShrink: 0 },
  bannerName:   { fontSize: 18, fontWeight: 700, color: '#111827' },
  bannerUsername:{ fontSize: 13, color: '#6b7280', marginTop: 2 },

  card:      { background: '#fff', borderRadius: 12, padding: '24px 28px', border: '1px solid #e5e7eb', marginBottom: 20 },
  cardTitle: { fontSize: 16, fontWeight: 600, color: '#111827', margin: '0 0 20px' },

  row2:  { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  field: { marginBottom: 16 },
  label: { display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6 },
  input: { width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', color: '#111827' },

  btnRow:  { display: 'flex', justifyContent: 'flex-end', marginTop: 4 },
  saveBtn: { padding: '9px 20px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer' },

  success: { background: '#d1fae5', color: '#065f46', border: '1px solid #6ee7b7', borderRadius: 8, padding: '9px 14px', fontSize: 13, marginBottom: 14 },
  error:   { background: '#fef2f2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: 8, padding: '9px 14px', fontSize: 13, marginBottom: 14 },
};
