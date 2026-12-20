import { ArrowLeft, PartyPopper, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import AuthModal from '../components/AuthModal';
import FlashcardItem from '../components/flashcards/FlashcardItem';
import FlashcardNav, {
  FLASHCARD_CATEGORIES,
  FLASHCARD_LEVELS,
} from '../components/flashcards/FlashcardNav';
import { useAuth } from '../context/AuthContext';
import { useFlashcardsNav } from '../context/FlashcardsContext';
import { api } from '../services/api';
import '../styles/flashcards.css';

const GUEST_PROGRESS_KEY = 'faststudy_flashcards_guest_v1';

function loadGuestIndex(category, level) {
  try {
    const raw = sessionStorage.getItem(GUEST_PROGRESS_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw);
    return Number(map[`${category}:${level}`] || 0);
  } catch {
    return 0;
  }
}

function saveGuestIndex(category, level, index) {
  try {
    const raw = sessionStorage.getItem(GUEST_PROGRESS_KEY);
    const map = raw ? JSON.parse(raw) : {};
    map[`${category}:${level}`] = index;
    sessionStorage.setItem(GUEST_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export default function FlashcardsPage() {
  const { isAuthenticated } = useAuth();
  const flashcardsCtx = useFlashcardsNav();

  const [mode, setMode] = useState('learn'); // 'learn' | 'review'
  const [category, setCategory] = useState('kanji');
  const [level, setLevel] = useState('basic');

  const [cards, setCards] = useState([]);
  const [totalCardsInLevel, setTotalCardsInLevel] = useState(0);
  const [offset, setOffset] = useState(0);
  const [cycleNumber, setCycleNumber] = useState(1);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [batchDoneInfo, setBatchDoneInfo] = useState(null);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [error, setError] = useState('');

  const [reviewSummary, setReviewSummary] = useState({ kanji: 0, vocab: 0, grammar: 0 });
  const [authModal, setAuthModal] = useState({ open: false, reason: '' });
  const pendingActionRef = useRef(null);
  const skipNextLearnFetchRef = useRef(false);
  const switchTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    };
  }, []);

  const fetchReviewSummary = useCallback(async () => {
    if (!isAuthenticated) {
      setReviewSummary({ kanji: 0, vocab: 0, grammar: 0 });
      return;
    }
    try {
      const res = await api.getFlashcardReviewSummary();
      if (res?.data) setReviewSummary(res.data);
    } catch {
      // Ignore summary fetch errors
    }
  }, [isAuthenticated]);

  const loadLearnBatch = useCallback(
    async (cat, lvl) => {
      setLoading(true);
      setError('');
      setBatchDoneInfo(null);
      setIsFlipped(false);
      try {
        const res = await api.getFlashcardBatch(cat, lvl);
        const data = res.data;
        const nextCards = data.cards || [];
        setCards(nextCards);
        setTotalCardsInLevel(data.totalCards || 0);
        setOffset(data.offset || 0);
        setCycleNumber(data.cycleNumber || 1);

        if (isAuthenticated) {
          // If user exited mid-batch, resume at the unfinished batch (start from index 0 of that batch)
          setCurrentIndex(0);
        } else {
          const savedIdx = loadGuestIndex(cat, lvl);
          setCurrentIndex(savedIdx < nextCards.length ? savedIdx : 0);
        }
      } catch (err) {
        setError(err.message || 'Không thể tải danh sách thẻ flashcard');
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated]
  );

  const loadReviewCards = useCallback(async (cat) => {
    setLoading(true);
    setError('');
    setBatchDoneInfo(null);
    setIsFlipped(false);
    try {
      const res = await api.getFlashcardReviewCards(cat);
      const nextCards = res.data?.cards || [];
      setCards(nextCards);
      setTotalCardsInLevel(nextCards.length);
      setCurrentIndex(0);
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách thẻ ôn tập');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviewSummary();
  }, [fetchReviewSummary]);

  useEffect(() => {
    if (mode === 'learn') {
      if (skipNextLearnFetchRef.current) {
        skipNextLearnFetchRef.current = false;
        return;
      }
      loadLearnBatch(category, level);
    }
  }, [mode, category, level, loadLearnBatch]);

  const currentCard = cards[currentIndex] || null;

  const runAfterUnflip = useCallback(
    (callback) => {
      if (switchTimerRef.current) {
        clearTimeout(switchTimerRef.current);
        switchTimerRef.current = null;
      }

      if (!isFlipped) {
        callback();
        return;
      }

      setIsFlipped(false);
      setIsTransitioning(true);
      switchTimerRef.current = setTimeout(() => {
        switchTimerRef.current = null;
        callback();
        setIsTransitioning(false);
      }, 400);
    },
    [isFlipped]
  );

  const advanceOrFinishBatch = useCallback(
    (apiResult = null) => {
      runAfterUnflip(() => {
        if (currentIndex + 1 < cards.length) {
          const nextIdx = currentIndex + 1;
          setCurrentIndex(nextIdx);
          if (!isAuthenticated && mode === 'learn') {
            saveGuestIndex(category, level, nextIdx);
          }
          return;
        }

        if (!isAuthenticated && mode === 'learn') {
          saveGuestIndex(category, level, 0);
        }

        setBatchDoneInfo({
          mode,
          cycleCompleted: Boolean(apiResult?.cycleCompleted),
          cycleNumber: apiResult?.cycleNumber || cycleNumber,
          count: cards.length,
        });
      });
    },
    [runAfterUnflip, currentIndex, cards.length, isAuthenticated, mode, category, level, cycleNumber]
  );

  const handleAction = useCallback(
    async (remembered, overrideCard = null) => {
      const targetCard = overrideCard || currentCard;
      if (!targetCard || submitting || isTransitioning) return;

      // "Chưa nhớ" requires authentication
      if (!remembered && !isAuthenticated) {
        pendingActionRef.current = { type: 'mark_unremembered', card: targetCard };
        setAuthModal({
          open: true,
          reason:
            'Vui lòng đăng nhập để lưu thẻ chưa nhớ vào tài khoản và ôn tập lại trên mọi thiết bị.',
        });
        return;
      }

      // Guest clicking "Đã nhớ" in learn mode -> just advance locally
      if (!isAuthenticated && mode === 'learn') {
        advanceOrFinishBatch();
        return;
      }

      setSubmitting(true);
      setError('');
      try {
        let resultData = null;
        if (mode === 'learn') {
          const res = await api.recordFlashcardProgress(targetCard.id, remembered);
          resultData = res.data;
          if (!remembered) {
            setReviewSummary((prev) => ({
              ...prev,
              [targetCard.category]: (prev[targetCard.category] || 0) + 1,
            }));
          }
        } else {
          await api.reviewFlashcard(targetCard.id, remembered);
          if (remembered) {
            setReviewSummary((prev) => ({
              ...prev,
              [targetCard.category]: Math.max(0, (prev[targetCard.category] || 1) - 1),
            }));
          }
        }
        advanceOrFinishBatch(resultData);
      } catch (err) {
        setError(err.message || 'Không thể lưu tiến độ thẻ');
      } finally {
        setSubmitting(false);
      }
    },
    [currentCard, submitting, isTransitioning, isAuthenticated, mode, advanceOrFinishBatch]
  );

  const handlePrev = useCallback(() => {
    if (currentIndex <= 0 || submitting || isTransitioning) return;
    runAfterUnflip(() => {
      setCurrentIndex((i) => Math.max(0, i - 1));
    });
  }, [currentIndex, submitting, isTransitioning, runAfterUnflip]);

  // Keyboard shortcuts: Space to flip, Left Arrow to go back (NO Right Arrow)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (authModal.open || batchDoneInfo || !currentCard) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsFlipped((v) => !v);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModal.open, batchDoneInfo, currentCard, handlePrev]);

  const handleSelectLearn = useCallback((cat, lvl) => {
    setMode('learn');
    setCategory(cat);
    setLevel(lvl);
  }, []);

  const handleSelectReview = useCallback(
    (cat) => {
      if (!isAuthenticated) {
        pendingActionRef.current = { type: 'open_review', category: cat };
        setAuthModal({
          open: true,
          reason: 'Vui lòng đăng nhập để xem và ôn tập các thẻ chưa nhớ của tài khoản bạn.',
        });
        return;
      }
      setMode('review');
      setCategory(cat);
      loadReviewCards(cat);
    },
    [isAuthenticated, loadReviewCards]
  );

  const setNavState = flashcardsCtx?.setNavState;
  const registerFlashcardsHandlers = flashcardsCtx?.registerFlashcardsHandlers;

  // Sync Flashcards navbar state & handlers into Topbar via FlashcardsContext
  useEffect(() => {
    setNavState?.({ mode, category, level, reviewSummary });
  }, [setNavState, mode, category, level, reviewSummary]);

  useEffect(() => {
    registerFlashcardsHandlers?.({
      onSelectLearn: handleSelectLearn,
      onSelectReview: handleSelectReview,
    });
    return () => {
      registerFlashcardsHandlers?.({
        onSelectLearn: null,
        onSelectReview: null,
      });
    };
  }, [registerFlashcardsHandlers, handleSelectLearn, handleSelectReview]);

  const handleAuthSuccess = async () => {
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;

    if (pending?.type === 'mark_unremembered' && pending.card) {
      skipNextLearnFetchRef.current = true;
      setSubmitting(true);
      try {
        if (mode === 'learn') {
          const res = await api.recordFlashcardProgress(pending.card.id, false);
          advanceOrFinishBatch(res.data);
        } else {
          await api.reviewFlashcard(pending.card.id, false);
          advanceOrFinishBatch();
        }
        await fetchReviewSummary();
      } catch (err) {
        setError(err.message || 'Không thể lưu thẻ chưa nhớ');
      } finally {
        setSubmitting(false);
      }
    } else if (pending?.type === 'open_review' && pending.category) {
      setMode('review');
      setCategory(pending.category);
      await fetchReviewSummary();
      await loadReviewCards(pending.category);
    }
  };

  const categoryLabel =
    FLASHCARD_CATEGORIES.find((c) => c.key === category)?.label || category;
  const levelLabel = FLASHCARD_LEVELS.find((l) => l.key === level)?.label || level;

  const flippedTotalCount =
    cards.length > 0 ? (mode === 'learn' ? offset + currentIndex + 1 : currentIndex + 1) : 0;
  const overallTotal = mode === 'learn' ? totalCardsInLevel : cards.length;

  return (
    <div className="container fc-page">
      <div className="fc-mobile-nav">
        <FlashcardNav
          mode={mode}
          activeCategory={category}
          activeLevel={level}
          reviewSummary={reviewSummary}
          isAuthenticated={isAuthenticated}
          onSelectLearn={handleSelectLearn}
          onSelectReview={handleSelectReview}
        />
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="section-card fc-state-card">
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>Đang tải thẻ flashcard...</p>
        </div>
      ) : batchDoneInfo ? (
        <div className="section-card fc-state-card">
          <PartyPopper size={40} color="var(--primary)" style={{ marginBottom: 12 }} />
          <h2 style={{ margin: '0 0 8px', fontSize: '1.3rem' }}>
            {batchDoneInfo.mode === 'review'
              ? `Hoàn thành lượt ôn tập ${categoryLabel}!`
              : batchDoneInfo.cycleCompleted
                ? `Chúc mừng! Bạn đã học hết toàn bộ ${categoryLabel} ${levelLabel}!`
                : `Hoàn thành ${batchDoneInfo.count} thẻ ${categoryLabel} ${levelLabel}!`}
          </h2>
          <p style={{ color: 'var(--text-muted)', margin: '0 0 20px' }}>
            {batchDoneInfo.mode === 'review'
              ? 'Các thẻ bạn chọn "Đã nhớ" đã được gỡ khỏi danh sách cần ôn.'
              : !isAuthenticated
                ? 'Đăng nhập để lưu tiến độ học và mở khóa 20 thẻ tiếp theo trên mọi thiết bị.'
                : batchDoneInfo.cycleCompleted
                  ? `Bạn đã hoàn thành vòng ${batchDoneInfo.cycleNumber - 1}. Bắt đầu vòng mới từ đầu nhé!`
                  : 'Tiến độ đã được đồng bộ vào tài khoản. Sẵn sàng cho 20 thẻ tiếp theo!'}
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            {batchDoneInfo.mode === 'review' ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadReviewCards(category)}
              >
                <RotateCcw size={16} />
                Kiểm tra lại danh sách ôn tập
              </button>
            ) : !isAuthenticated ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    setAuthModal({
                      open: true,
                      reason: 'Đăng nhập để lưu tiến độ và học 20 thẻ tiếp theo.',
                    })
                  }
                >
                  Đăng nhập để học tiếp
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => loadLearnBatch(category, level)}
                >
                  Lật lại 20 thẻ này
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => loadLearnBatch(category, level)}
              >
                {batchDoneInfo.cycleCompleted ? 'Bắt đầu vòng mới' : 'Học 20 thẻ tiếp theo'}
              </button>
            )}
          </div>
        </div>
      ) : cards.length === 0 ? (
        <div className="section-card fc-state-card">
          <h3 style={{ margin: '0 0 8px' }}>
            {mode === 'review'
              ? `Không có thẻ ${categoryLabel} nào cần ôn tập`
              : `Chưa có thẻ cho mục ${categoryLabel} ${levelLabel}`}
          </h3>
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>
            {mode === 'review'
              ? 'Khi học, những thẻ bạn bấm "Chưa nhớ" sẽ xuất hiện tại đây.'
              : 'Vui lòng chọn cấp độ hoặc mục học khác.'}
          </p>
        </div>
      ) : (
        <>
          <div className="fc-stage">
            <button
              type="button"
              className="fc-prev-btn"
              onClick={handlePrev}
              disabled={currentIndex === 0 || submitting || isTransitioning}
              title="Quay lại thẻ trước (←)"
              aria-label="Quay lại thẻ trước"
            >
              <ArrowLeft size={20} />
            </button>

            <FlashcardItem
              card={currentCard}
              isFlipped={isFlipped}
              onFlip={() => {
                if (!isTransitioning) setIsFlipped((v) => !v);
              }}
            />

            <div className="fc-stage-spacer" aria-hidden="true" />
          </div>

          <div className="fc-actions-row">
            <button
              type="button"
              className="btn fc-action-btn fc-btn-unremembered"
              disabled={submitting || isTransitioning}
              onClick={() => handleAction(false)}
            >
              Chưa nhớ
            </button>

            <button
              type="button"
              className="btn fc-action-btn fc-btn-remembered"
              disabled={submitting || isTransitioning}
              onClick={() => handleAction(true)}
            >
              Đã nhớ
            </button>
          </div>

          <div className="fc-bottom-meta">
            <span className="fc-counter-pill">
              Đã lật: <strong>{flippedTotalCount} / {overallTotal}</strong> thẻ
            </span>
          </div>
        </>
      )}

      <AuthModal
        isOpen={authModal.open}
        reasonMessage={authModal.reason}
        onClose={() => {
          pendingActionRef.current = null;
          setAuthModal({ open: false, reason: '' });
        }}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
