import { BookOpenCheck, FolderKanban, LogIn, LogOut, Timer, Zap } from 'lucide-react';
import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();

  const initials = user?.full_name
    ? user.full_name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((w) => w[0]?.toUpperCase())
        .join('')
    : 'U';

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-icon">
            <BookOpenCheck size={20} />
          </span>
          <span>Fast Study</span>
        </Link>

        <nav className="nav-menu" aria-label="Điều hướng chính">
          <NavLink to="/" end className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}>
            <Zap size={16} />
            <span>Ôn thi</span>
          </NavLink>
          <NavLink to="/thi-thu" className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}>
            <Timer size={16} />
            <span>Thi thử</span>
          </NavLink>
          <NavLink to="/kho-de" className={({ isActive }) => `nav-tab ${isActive ? 'active' : ''}`}>
            <FolderKanban size={16} />
            <span>Kho đề</span>
          </NavLink>
        </nav>

        <div className="nav-auth">
          {isAuthenticated ? (
            <div className="user-chip">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt={user.full_name} className="user-avatar-img" />
              ) : (
                <span className="user-avatar-fallback">{initials}</span>
              )}
              <span className="user-name">{user.full_name}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={logout} title="Đăng xuất">
                <LogOut size={15} />
                <span className="hide-mobile">Đăng xuất</span>
              </button>
            </div>
          ) : (
            <Link to="/auth" className="btn btn-primary btn-sm">
              <LogIn size={15} />
              <span>Đăng nhập / Đăng ký</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
