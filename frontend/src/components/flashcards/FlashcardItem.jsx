import { Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FLASHCARD_LEVELS } from './FlashcardNav';

function speakJapanese(text, e) {
  if (e) e.stopPropagation();
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    // Strip furigana inside parentheses like （かわ） so TTS reads cleanly
    const cleaned = text.replace(/（[^）]*）|\([^)]*\)/g, '');
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'ja-JP';
    utter.rate = 0.9;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors on unsupported browsers
  }
}

function getLevelLabel(levelKey) {
  return FLASHCARD_LEVELS.find((l) => l.key === levelKey)?.label || levelKey?.toUpperCase();
}

export default function FlashcardItem({ card, isFlipped, onFlip }) {
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, []);

  if (!card) return null;

  const handleBackScroll = () => {
    setIsScrolling(true);
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, 900);
  };

  const meta = card.metadata || {};
  const levelLabel = getLevelLabel(card.level);

  const renderKanjiFront = () => (
    <div className="fc-face-center">
      <div className="fc-kanji-hero">{card.front_main}</div>
      <div className="fc-flip-hint">Bấm để lật thẻ</div>
    </div>
  );

  const renderKanjiBack = () => (
    <div className="fc-back-layout">
      <div className="fc-back-top">
        <div className="fc-kanji-small">{card.front_main}</div>
        {meta.hanViet && <div className="fc-hanviet">{meta.hanViet}</div>}
        <div className="fc-meaning-sub">{card.back_main}</div>
      </div>

      <hr className="fc-dashed-divider" />

      <div className="fc-back-details">
        {meta.vocab && (
          <div className="fc-detail-block">
            <div className="fc-detail-label">TỪ VỰNG</div>
            <div className="fc-detail-text">
              {meta.vocab.replace(/\s*\/\s*[a-zA-Z0-9\-'\s]+(?=\))/g, '')}
            </div>
          </div>
        )}

        {meta.example && (
          <div className="fc-detail-block">
            <div className="fc-detail-label">VÍ DỤ</div>
            <div className="fc-example-jp">{meta.example.jp}</div>
            {meta.example.romaji && <div className="fc-example-romaji">{meta.example.romaji}</div>}
            {meta.example.vi && <div className="fc-example-vi">{meta.example.vi}</div>}
          </div>
        )}
      </div>
    </div>
  );

  const renderVocabFront = () => (
    <div className="fc-face-center">
      <div className="fc-front-kicker">NGHĨA</div>
      {meta.emoji && <div className="fc-emoji-hero">{meta.emoji}</div>}
      <div className="fc-vocab-meaning-hero">{card.front_main}</div>
      <div className="fc-flip-hint">Bấm để lật thẻ</div>
    </div>
  );

  const renderVocabBack = () => (
    <div className="fc-back-layout">
      <div className="fc-back-top">
        {meta.emoji && <div className="fc-emoji-sm">{meta.emoji}</div>}
        <div className="fc-vocab-jp-hero">{card.back_main}</div>
        {meta.kana && <div className="fc-vocab-kana">{meta.kana}</div>}
        {meta.romaji && <div className="fc-vocab-romaji">{meta.romaji}</div>}
        <div className="fc-meaning-sub">{card.front_main}</div>
      </div>

      <hr className="fc-dashed-divider" />

      <div className="fc-back-details">
        {meta.example && (
          <div className="fc-detail-block">
            <div className="fc-example-jp">{meta.example.jp}</div>
            {meta.example.romaji && <div className="fc-example-romaji">{meta.example.romaji}</div>}
            {meta.example.vi && <div className="fc-example-vi">{meta.example.vi}</div>}
          </div>
        )}
      </div>
    </div>
  );

  const renderGrammarFront = () => (
    <div className="fc-face-center">
      <span className="fc-grammar-badge">NGỮ PHÁP • {levelLabel}</span>
      <div className="fc-grammar-hero">{card.front_main}</div>
      <div className="fc-flip-hint">Bấm để lật thẻ</div>
    </div>
  );

  const renderGrammarBack = () => {
    const examples = Array.isArray(meta.examples) ? meta.examples : [];
    return (
      <div className="fc-back-layout">
        <div className="fc-back-top">
          <div className="fc-grammar-pattern-sm">{card.front_main}</div>
          <div className="fc-grammar-meaning">{card.back_main}</div>
          {meta.structure && <div className="fc-grammar-structure">{meta.structure}</div>}
        </div>

        <hr className="fc-dashed-divider" />

        <div className="fc-back-details">
          {examples.length > 0 && (
            <div className="fc-detail-block">
              <div className="fc-detail-label">VÍ DỤ</div>
              {examples.map((ex, idx) => (
                <div key={idx} style={{ marginBottom: idx < examples.length - 1 ? 8 : 0 }}>
                  <div className="fc-example-jp">{ex.jp}</div>
                  {ex.romaji && <div className="fc-example-romaji">{ex.romaji}</div>}
                  {ex.vi && <div className="fc-example-vi">{ex.vi}</div>}
                </div>
              ))}
            </div>
          )}

          {meta.note && (
            <div className="fc-detail-block">
              <div className="fc-detail-label">LƯU Ý</div>
              <div className="fc-grammar-note">{meta.note}</div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const frontSpeakText =
    card.category === 'kanji'
      ? meta.vocab?.split('—')[0] || card.front_main
      : card.category === 'grammar'
        ? meta.examples?.[0]?.jp || card.front_main
        : '';

  const backSpeakText =
    card.category === 'vocab'
      ? card.back_main
      : card.category === 'kanji'
        ? meta.example?.jp || card.front_main
        : meta.examples?.[0]?.jp || card.front_main;

  return (
    <div
      className={`fc-card-scene ${isFlipped ? 'is-flipped' : ''}`}
      onClick={onFlip}
      role="button"
      tabIndex={0}
      aria-label="Thẻ flashcard, bấm để lật"
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onFlip();
        }
      }}
    >
      <div className="fc-card-inner">
        {/* Mặt trước */}
        <div className="fc-card-face fc-card-front">
          <div className="fc-card-corner-top">
            <span className="fc-level-tag">{levelLabel}</span>
            {frontSpeakText && (
              <button
                type="button"
                className="fc-speak-btn"
                title="Nghe phát âm tiếng Nhật"
                onClick={(e) => speakJapanese(frontSpeakText, e)}
              >
                <Volume2 size={17} />
              </button>
            )}
          </div>

          {card.category === 'kanji' && renderKanjiFront()}
          {card.category === 'vocab' && renderVocabFront()}
          {card.category === 'grammar' && renderGrammarFront()}
        </div>

        {/* Mặt sau */}
        <div
          className={`fc-card-face fc-card-back ${isScrolling ? 'is-scrolling' : ''}`}
          onScroll={handleBackScroll}
        >
          <div className="fc-card-corner-top">
            <span className="fc-level-tag">{levelLabel}</span>
            {backSpeakText && (
              <button
                type="button"
                className="fc-speak-btn"
                title="Nghe phát âm tiếng Nhật"
                onClick={(e) => speakJapanese(backSpeakText, e)}
              >
                <Volume2 size={17} />
              </button>
            )}
          </div>

          {card.category === 'kanji' && renderKanjiBack()}
          {card.category === 'vocab' && renderVocabBack()}
          {card.category === 'grammar' && renderGrammarBack()}
        </div>
      </div>
    </div>
  );
}
