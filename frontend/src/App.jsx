import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import { AuthProvider } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import ExamBankPage from './pages/ExamBankPage';
import FastStudyPage from './pages/FastStudyPage';
import MockExamPage from './pages/MockExamPage';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Topbar onToggleSidebar={() => setSidebarOpen((v) => !v)} />
          <div className="app-body">
            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
            <main className="workspace-main">
              <Routes>
                <Route path="/" element={<FastStudyPage />} />
                <Route
                  path="/thi-thu"
                  element={
                    <ProtectedRoute>
                      <MockExamPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/thi-thu/:examId"
                  element={
                    <ProtectedRoute>
                      <MockExamPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/kho-de"
                  element={
                    <ProtectedRoute>
                      <ExamBankPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
