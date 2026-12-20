import { LogIn, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal({ isOpen, reasonMessage = '', onClose, onSuccess }) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ fullName, email, password });
      }
      onSuccess?.();
      onClose?.();
    } catch (err) {
      setError(err.message || 'Đăng nhập thất bại. Vui lòng kiểm tra lại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fc-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="fc-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="fc-modal-header">
          <h3 className="fc-modal-title">
            {mode === 'login' ? (
              <>
                <LogIn size={18} color="var(--primary)" /> Đăng nhập tài khoản
              </>
            ) : (
              <>
                <UserPlus size={18} color="var(--primary)" /> Đăng ký tài khoản mới
              </>
            )}
          </h3>
          <button
            type="button"
            className="fc-icon-btn"
            onClick={onClose}
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        {reasonMessage && (
          <div className="fc-modal-notice">
            {reasonMessage}
          </div>
        )}

        {error && (
          <div className="alert alert-error" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="fc-modal-form">
          {mode === 'register' && (
            <div className="field-group">
              <label className="field-label" htmlFor="auth-modal-name">
                Họ và tên
              </label>
              <input
                id="auth-modal-name"
                type="text"
                className="input"
                placeholder="Nguyễn Văn A"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="auth-modal-email">
              Email
            </label>
            <input
              id="auth-modal-email"
              type="email"
              className="input"
              placeholder="ban@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="auth-modal-password">
              Mật khẩu
            </label>
            <input
              id="auth-modal-password"
              type="password"
              className="input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: 4 }}
            disabled={loading}
          >
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập'
                : 'Tạo tài khoản'}
          </button>
        </form>

        <div className="fc-modal-footer">
          {mode === 'login' ? (
            <span>
              Chưa có tài khoản?{' '}
              <button
                type="button"
                className="fc-link-btn"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
              >
                Đăng ký ngay
              </button>
            </span>
          ) : (
            <span>
              Đã có tài khoản?{' '}
              <button
                type="button"
                className="fc-link-btn"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
              >
                Đăng nhập
              </button>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
