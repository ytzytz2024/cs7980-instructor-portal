import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import ScenariosPage from './pages/ScenariosPage';
import ContentCreationPage from './pages/ContentCreationPage';
import ProfilePage from './pages/ProfilePage';

function PrivateRoute({ children }) {
  return localStorage.getItem('token') ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route path="/" element={
          <PrivateRoute><Layout /></PrivateRoute>
        }>
          <Route index element={<DashboardPage />} />
          <Route path="scenarios" element={<ScenariosPage />} />
          <Route path="scenarios/new" element={<ContentCreationPage />} />
          <Route path="scenarios/:id/edit" element={<ContentCreationPage />} />
          <Route path="analytics" element={<ComingSoon label="Analytics" />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function ComingSoon({ label }) {
  return (
    <div style={{ padding: 48, color: '#6b7280', fontSize: 16 }}>
      <h2 style={{ color: '#111827' }}>{label}</h2>
      <p>Coming soon — data model TBD with gamification team.</p>
    </div>
  );
}
