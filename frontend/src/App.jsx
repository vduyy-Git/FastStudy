import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import { AuthProvider } from './context/AuthContext';
import { FlashcardsProvider } from './context/FlashcardsContext';
import AuthPage from './pages/AuthPage';
import ExamBankPage from './pages/ExamBankPage';
import FastStudyPage from './pages/FastStudyPage';
import FlashcardsPage from './pages/FlashcardsPage';
import MockExamPage from './pages/MockExamPage';

function DocumentTitleUpdater() {
  const { pathname } = useLocation();

  useEffect(() => {
    let pageName = 'Ôn thi trắc nghiệm';
    if (pathname.startsWith('/thi-thu')) {
      pageName = 'Bài kiểm tra';
    } else if (pathname.startsWith('/kho-de')) {
      pageName = 'Tài liệu & Kho đề';
    } else if (pathname.startsWith('/flashcards')) {
      pageName = 'Flashcards - Học tiếng Nhật';
    } else if (pathname.startsWith('/auth')) {
      pageName = 'Đăng nhập';
    }
    document.title = `Fast Study - ${pageName}`;
  }, [pathname]);

  return null;
}

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AuthProvider>
      <FlashcardsProvider>
        <BrowserRouter>
        <DocumentTitleUpdater />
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
                <Route path="/flashcards" element={<FlashcardsPage />} />
                <Route path="/auth" element={<AuthPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
          </div>
        </div>
        </BrowserRouter>
      </FlashcardsProvider>
    </AuthProvider>
  );
}
