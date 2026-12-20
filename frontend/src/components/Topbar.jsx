import { BookOpenCheck, LogIn, LogOut, Menu } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useFlashcardsNav } from '../context/FlashcardsContext';
import FlashcardNav from './flashcards/FlashcardNav';

export default function Topbar({ onToggleSidebar }) {
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const flashcardsCtx = useFlashcardsNav();
  const isFlashcardsPage = location.pathname.startsWith('/flashcards');

  const initials = user?.full_name
    ? user.full_name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((w) => w[0]?.toUpperCase())
        .join('')
    : 'U';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          onClick={onToggleSidebar}
          aria-label="Mở menu"
        >
          <Menu size={20} />
        </button>
        <Link to="/" className="brand">
          <span className="brand-icon">
            <BookOpenCheck size={19} />
          </span>
          <span>Fast Study</span>
        </Link>
      </div>

      {isFlashcardsPage && flashcardsCtx && (
        <div className="topbar-flashcards-nav">
          <FlashcardNav
            mode={flashcardsCtx.navState.mode}
            activeCategory={flashcardsCtx.navState.category}
            activeLevel={flashcardsCtx.navState.level}
            reviewSummary={flashcardsCtx.navState.reviewSummary}
            isAuthenticated={isAuthenticated}
            onSelectLearn={(cat, lvl) => flashcardsCtx.onSelectLearn?.(cat, lvl)}
            onSelectReview={(cat) => flashcardsCtx.onSelectReview?.(cat)}
          />
        </div>
      )}

      <div className="topbar-right">
        {isAuthenticated ? (
          <div className="user-chip">
            {user.avatar_url ? (
              <img src={user.avatar_url} alt={user.full_name} className="user-avatar-img" />
            ) : (
              <span className="user-avatar-fallback">{initials}</span>
            )}
            <span className="user-name">{user.full_name}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={logout}
              title="Đăng xuất"
            >
              <LogOut size={15} />
              <span className="hide-mobile">Đăng xuất</span>
            </button>
          </div>
        ) : (
          <Link to="/auth" className="pill-dark-btn">
            <LogIn size={15} />
            <span>Đăng nhập</span>
          </Link>
        )}
      </div>
    </header>
  );
}
