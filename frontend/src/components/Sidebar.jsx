import { ClipboardCheck, FolderOpen, Languages, Sparkles, X } from 'lucide-react';
import { NavLink } from 'react-router-dom';

export default function Sidebar({ isOpen, onClose }) {
  return (
    <>
      {isOpen && <div className="sidebar-backdrop" onClick={onClose} />}
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-mobile-head">
          <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Menu</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Menu chính">
          <NavLink
            to="/"
            end
            onClick={onClose}
            className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
          >
            <Sparkles size={18} />
            <span>Flash study - Ôn thi trắc nghiệm</span>
          </NavLink>

          <NavLink
            to="/thi-thu"
            onClick={onClose}
            className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
          >
            <ClipboardCheck size={18} />
            <span>Bài kiểm tra</span>
          </NavLink>

          <NavLink
            to="/kho-de"
            onClick={onClose}
            className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
          >
            <FolderOpen size={18} />
            <span>Tài liệu &amp; Kho đề</span>
          </NavLink>

          <NavLink
            to="/flashcards"
            onClick={onClose}
            className={({ isActive }) => `sidebar-item ${isActive ? 'active' : ''}`}
          >
            <Languages size={18} />
            <span>Flashcards - Học tiếng Nhật</span>
          </NavLink>
        </nav>
      </aside>
    </>
  );
}
