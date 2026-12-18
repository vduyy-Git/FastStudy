import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import ExamBankPage from './pages/ExamBankPage';
import FastStudyPage from './pages/FastStudyPage';
import MockExamPage from './pages/MockExamPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="app-shell">
          <Navbar />
          <main className="app-main">
            <Routes>
              <Route path="/" element={<FastStudyPage />} />
              <Route path="/thi-thu" element={<MockExamPage />} />
              <Route path="/thi-thu/:examId" element={<MockExamPage />} />
              <Route path="/kho-de" element={<ExamBankPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
