import { NavLink, useNavigate } from 'react-router-dom';

const NAV_ITEMS = [
  { label: 'Dashboard', path: '/' },
  { label: 'Scenarios', path: '/scenarios' },
  { label: 'Analytics', path: '/analytics' }
];

export default function Sidebar() {
  const navigate = useNavigate();
  const raw = localStorage.getItem('instructor');
  const instructor = raw ? JSON.parse(raw) : null;

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('instructor');
    navigate('/login');
  }

  return (
    <aside style={styles.sidebar}>
      {/* Logo */}
      <div style={styles.logo}>
        <div style={styles.logoIcon}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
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

      {/* Nav */}
      <nav style={styles.nav}>
        {NAV_ITEMS.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            style={({ isActive }) => ({
              ...styles.navItem,
              ...(isActive ? styles.navItemActive : {})
            })}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* User — click avatar/name area to go to Profile page */}
      <div style={styles.user}>
        <div style={styles.userClickable} onClick={() => navigate('/profile')}>
          <div style={styles.avatar}>
            {instructor?.name ? instructor.name[0].toUpperCase() : 'I'}
          </div>
          <div style={styles.userInfo}>
            <div style={styles.userName}>{instructor?.name || 'Instructor'}</div>
            <div style={styles.userRole}>Edit Profile</div>
          </div>
        </div>
        <button onClick={handleLogout} style={styles.logoutBtn} title="Logout">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6b7280" strokeWidth="2">
            <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
        </button>
      </div>
    </aside>
  );
}


const styles = {
  sidebar: {
    width: 200,
    minHeight: '100vh',
    background: '#fff',
    borderRight: '1px solid #e5e7eb',
    display: 'flex',
    flexDirection: 'column',
    padding: '20px 0',
    flexShrink: 0
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '0 20px 24px'
  },
  logoIcon: {
    width: 36,
    height: 36,
    background: '#3b82f6',
    borderRadius: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  logoName: { fontSize: 15, fontWeight: 700, color: '#111827', lineHeight: 1.2 },
  logoSub:  { fontSize: 11, color: '#6b7280' },
  nav: { flex: 1, padding: '0 12px' },
  navItem: {
    display: 'block',
    padding: '9px 12px',
    borderRadius: 8,
    fontSize: 14,
    fontWeight: 500,
    color: '#374151',
    textDecoration: 'none',
    marginBottom: 2,
    transition: 'background 0.15s'
  },
  navItemActive: {
    background: '#eff6ff',
    color: '#2563eb'
  },
  user: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '16px 20px 0',
    borderTop: '1px solid #e5e7eb',
    marginTop: 8
  },
  userClickable: {
    display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0,
    cursor: 'pointer', borderRadius: 8, padding: '4px 0',
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: '#2563eb',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 13,
    fontWeight: 600,
    flexShrink: 0
  },
  userInfo: { flex: 1, minWidth: 0 },
  userName:  { fontSize: 13, fontWeight: 600, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  userRole:  { fontSize: 11, color: '#6b7280' },
  logoutBtn: { background: 'none', border: 'none', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center' }
};
