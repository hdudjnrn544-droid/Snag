import { Link, Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell.jsx';
import Dashboard from './pages/Dashboard.jsx';
import CreateClone from './pages/CreateClone.jsx';
import CloneDetails from './pages/CloneDetails.jsx';
import Settings from './pages/Settings.jsx';
import CloneHistory from './pages/CloneHistory.jsx';
import CloneReports from './pages/CloneReports.jsx';
import Support from './pages/Support.jsx';
import FeatureRequests from './pages/FeatureRequests.jsx';

function NotFound() {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-16 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-mute">404</p>
      <h1 className="text-lg font-semibold text-white">That page does not exist</h1>
      <p className="max-w-sm text-sm text-mute">
        The link may be out of date. Head back to your dashboard to keep working.
      </p>
      <Link to="/dashboard" className="btn-primary mt-2">
        Go to dashboard
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/create-clone" element={<CreateClone />} />
        <Route path="/clone-details" element={<CloneDetails />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/clone-history" element={<CloneHistory />} />
        <Route path="/clone-reports" element={<CloneReports />} />
        <Route path="/support" element={<Support />} />
        <Route path="/feature-requests" element={<FeatureRequests />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppShell>
  );
}
