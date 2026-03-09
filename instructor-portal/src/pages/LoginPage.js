import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../api/auth';

export default function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState({ name: '', username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let data;
      if (mode === 'login') {
        data = await authApi.login(form.username, form.password);
      } else {
        data = await authApi.register(form.username, form.password, form.name);
      }
      localStorage.setItem('token', data.token);
      localStorage.setItem('instructor', JSON.stringify(data.instructor));
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        {/* Logo */}
        <div style={styles.logoRow}>
          <div style={styles.logoIcon}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/>
              <path d="M2 17l10 5 10-5"/>
              <path d="M2 12l10 5 10-5"/>
            </svg>
          </div>
          <div>
            <div style={styles.logoName}>CyberTrain</div>
            <div style={styles.logoSub}>Instructor Portal</div>
          </div>
        </div>

        <h2 style={styles.title}>{mode === 'login' ? 'Sign in' : 'Create account'}</h2>

        {error && <div style={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div style={styles.field}>
              <label style={styles.label}>Name</label>
              <input name="name" value={form.name} onChange={handleChange} style={styles.input} placeholder="Dr. Jane Doe" required />
            </div>
          )}
          <div style={styles.field}>
            <label style={styles.label}>Username</label>
            <input name="username" value={form.username} onChange={handleChange} style={styles.input} placeholder="e.g. dr_jane_doe" required />
          </div>
          <div style={styles.field}>
            <label style={styles.label}>Password</label>
            <input name="password" type="password" value={form.password} onChange={handleChange} style={styles.input} placeholder="••••••••" required />
          </div>
          <button type="submit" disabled={loading} style={styles.btn}>
            {loading ? 'Loading…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div style={styles.toggle}>
          {mode === 'login' ? (
            <>Don't have an account? <button style={styles.link} onClick={() => setMode('register')}>Register</button></>
          ) : (
            <>Already have an account? <button style={styles.link} onClick={() => setMode('login')}>Sign in</button></>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f9fafb' },
  card: { background: '#fff', borderRadius: 12, padding: '40px 36px', width: 380, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  logoRow: { display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 },
  logoIcon: { width: 40, height: 40, background: '#3b82f6', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  logoName: { fontSize: 16, fontWeight: 700, color: '#111827' },
  logoSub:  { fontSize: 12, color: '#6b7280' },
  title:    { fontSize: 22, fontWeight: 700, color: '#111827', margin: '0 0 20px' },
  error:    { background: '#fef2f2', color: '#dc2626', borderRadius: 8, padding: '10px 14px', fontSize: 13, marginBottom: 16 },
  field:    { marginBottom: 16 },
  label:    { display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6 },
  input:    { width: '100%', padding: '9px 12px', border: '1px solid #d1d5db', borderRadius: 8, fontSize: 14, outline: 'none', boxSizing: 'border-box', color: '#111827' },
  btn:      { width: '100%', padding: '10px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 4 },
  toggle:   { textAlign: 'center', marginTop: 20, fontSize: 13, color: '#6b7280' },
  link:     { background: 'none', border: 'none', color: '#2563eb', fontSize: 13, fontWeight: 500, cursor: 'pointer', padding: 0 }
};
