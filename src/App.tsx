import { NavLink, Route, Routes, Navigate } from 'react-router-dom';
import UploadPage from './pages/UploadPage';
import QueryPage from './pages/QueryPage';
import { DataProvider } from './state/DataContext';
import { ToastHost } from './components/Toast';

export default function App() {
  return (
    <DataProvider>
      <div className="app-shell">
        <header className="header">
          <div className="row" style={{ gap: 10 }}>
            <span style={{ fontWeight: 700 }}>MEST Demo</span>
            <span className="muted" style={{ fontSize: 13 }}>上传与查询</span>
          </div>
          <nav className="nav" aria-label="主导航">
            <NavLink to="/upload" className={({ isActive }) => isActive ? 'active' : ''}>上传</NavLink>
            <NavLink to="/query" className={({ isActive }) => isActive ? 'active' : ''}>查询</NavLink>
          </nav>
        </header>

        <main style={{ paddingTop: 16 }}>
          <Routes>
            <Route path="/" element={<Navigate to="/upload" replace />} />
            <Route path="/upload" element={<UploadPage />} />
            <Route path="/query" element={<QueryPage />} />
            <Route path="*" element={<Navigate to="/upload" replace />} />
          </Routes>
        </main>
      </div>
      <ToastHost />
    </DataProvider>
  );
}
