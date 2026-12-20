import { BookOpen, ChevronDown, Languages, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export const FLASHCARD_CATEGORIES = [
  { key: 'kanji', label: 'Kanji', icon: Languages },
  { key: 'vocab', label: 'Từ vựng', icon: BookOpen },
  { key: 'grammar', label: 'Ngữ pháp', icon: Sparkles },
];

export const FLASHCARD_LEVELS = [
  { key: 'basic', label: 'Cơ bản' },
  { key: 'n5', label: 'N5' },
  { key: 'n4', label: 'N4' },
  { key: 'n3', label: 'N3' },
  { key: 'n2', label: 'N2' },
  { key: 'n1', label: 'N1' },
];

export default function FlashcardNav({
  mode,
  activeCategory,
  activeLevel,
  reviewSummary,
  isAuthenticated,
  onSelectLearn,
  onSelectReview,
}) {
  const [openMenu, setOpenMenu] = useState(null);
  const navRef = useRef(null);

  const canHoverOpen = () =>
    typeof window !== 'undefined' &&
    window.innerWidth > 900 &&
    window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('pointerdown', handleOutsideClick);
    return () => document.removeEventListener('pointerdown', handleOutsideClick);
  }, []);

  const totalReviewCount =
    (reviewSummary?.kanji || 0) + (reviewSummary?.vocab || 0) + (reviewSummary?.grammar || 0);

  return (
    <nav ref={navRef} className="fc-navbar" aria-label="Danh mục Flashcards tiếng Nhật">
      {FLASHCARD_CATEGORIES.map((cat) => {
        const Icon = cat.icon;
        const isActive = mode === 'learn' && activeCategory === cat.key;
        const isOpen = openMenu === cat.key;

        return (
          <div
            key={cat.key}
            className={`fc-nav-item ${isOpen ? 'open' : ''}`}
            onMouseEnter={() => {
              if (canHoverOpen()) setOpenMenu(cat.key);
            }}
            onMouseLeave={() => {
              if (canHoverOpen()) setOpenMenu((prev) => (prev === cat.key ? null : prev));
            }}
          >
            <button
              type="button"
              className={`fc-nav-trigger ${isActive ? 'active' : ''}`}
              onClick={() => {
                if (canHoverOpen()) return;
                setOpenMenu((prev) => (prev === cat.key ? null : cat.key));
              }}
              aria-expanded={isOpen}
            >
              <Icon size={16} />
              <span>{cat.label}</span>
              {isActive && (
                <span className="fc-nav-active-pill">
                  {FLASHCARD_LEVELS.find((l) => l.key === activeLevel)?.label}
                </span>
              )}
              <ChevronDown size={14} className="fc-nav-chevron" />
            </button>

            <div className="fc-dropdown" role="menu">
              {FLASHCARD_LEVELS.map((lvl) => {
                const isLevelActive = isActive && activeLevel === lvl.key;
                return (
                  <button
                    key={lvl.key}
                    type="button"
                    role="menuitem"
                    className={`fc-dropdown-item ${isLevelActive ? 'active' : ''}`}
                    onClick={() => {
                      onSelectLearn(cat.key, lvl.key);
                      setOpenMenu(null);
                    }}
                  >
                    <span>{lvl.label}</span>
                    {lvl.key === 'basic' && <span className="fc-dropdown-sub">Nhập môn</span>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      <div
        className={`fc-nav-item ${openMenu === 'review' ? 'open' : ''}`}
        onMouseEnter={() => {
          if (canHoverOpen()) setOpenMenu('review');
        }}
        onMouseLeave={() => {
          if (canHoverOpen()) setOpenMenu((prev) => (prev === 'review' ? null : prev));
        }}
      >
        <button
          type="button"
          className={`fc-nav-trigger fc-nav-review ${mode === 'review' ? 'active' : ''}`}
          onClick={() => {
            if (canHoverOpen()) return;
            setOpenMenu((prev) => (prev === 'review' ? null : 'review'));
          }}
          aria-expanded={openMenu === 'review'}
        >
          <RotateCcw size={16} />
          <span>Ôn tập</span>
          {isAuthenticated && totalReviewCount > 0 && (
            <span className="fc-review-badge">{totalReviewCount}</span>
          )}
          <ChevronDown size={14} className="fc-nav-chevron" />
        </button>

        <div className="fc-dropdown fc-dropdown-right" role="menu">
          {FLASHCARD_CATEGORIES.map((cat) => {
            const count = reviewSummary?.[cat.key] || 0;
            const isReviewCatActive = mode === 'review' && activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                role="menuitem"
                className={`fc-dropdown-item ${isReviewCatActive ? 'active' : ''}`}
                onClick={() => {
                  onSelectReview(cat.key);
                  setOpenMenu(null);
                }}
              >
                <span>Ôn tập {cat.label}</span>
                {isAuthenticated && (
                  <span className={`fc-count-chip ${count > 0 ? 'has-items' : ''}`}>{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
