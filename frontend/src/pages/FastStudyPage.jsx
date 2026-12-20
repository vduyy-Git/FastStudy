import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileUp,
  Flag,
  KeyRound,
  RotateCcw,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SAMPLE_ANSWERS_TEXT, SAMPLE_QUESTIONS_TEXT } from '../data/sampleQuiz';
import { api } from '../services/api';
import { parseAnswerKey, parseQuestions } from '../utils/quizParser';
import { readQuizFileText } from '../utils/readQuizFile';

const STORAGE_KEY = 'faststudy_practice_state_v1';

function getGradeLabel(score10) {
  if (score10 >= 9) return { text: 'Xuất sắc!', color: '#16a34a' };
  if (score10 >= 8) return { text: 'Giỏi!', color: '#2563eb' };
  if (score10 >= 6.5) return { text: 'Khá!', color: '#4f46e5' };
  if (score10 >= 5) return { text: 'Trung bình', color: '#d97706' };
  return { text: 'Cần ôn tập thêm', color: '#dc2626' };
}

function loadSavedState() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function FastStudyPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();
  const saved = useMemo(() => loadSavedState(), []);

  const [rawQuestions, setRawQuestions] = useState(
    saved && typeof saved.rawQuestions === 'string' ? saved.rawQuestions : SAMPLE_QUESTIONS_TEXT
  );
  const [rawAnswers, setRawAnswers] = useState(
    saved && typeof saved.rawAnswers === 'string' ? saved.rawAnswers : SAMPLE_ANSWERS_TEXT
  );
  const [quizItems, setQuizItems] = useState(Array.isArray(saved?.quizItems) ? saved.quizItems : []);
  const [selections, setSelections] = useState(saved?.selections || {});
  const [showSummary, setShowSummary] = useState(Boolean(saved?.showSummary));
  const [isInputCollapsed, setIsInputCollapsed] = useState(Boolean(saved?.quizItems?.length));

  // Save-to-bank modal state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveTags, setSaveTags] = useState('');
  const [savePublic] = useState(false);
  const [savingToBank, setSavingToBank] = useState(false);
  const [saveMessage, setSaveMessage] = useState(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState('');

  const quizSectionRef = useRef(null);
  const summarySectionRef = useRef(null);
  const fileInputRef = useRef(null);

  // Load exam passed from Kho đề
  useEffect(() => {
    const incomingExam = location.state?.examSet;
    if (incomingExam && Array.isArray(incomingExam.questions)) {
      const mapped = incomingExam.questions.map((q, idx) => {
        const correctOpt = q.options.find((o) => o.is_correct);
        return {
          id: q.id || idx + 1,
          number: q.order_index || idx + 1,
          question: q.content,
          options: q.options.map((o) => ({ key: o.key, text: o.content })),
          correctKey: correctOpt ? correctOpt.key : '',
        };
      });
      setQuizItems(mapped);
      setSelections({});
      setShowSummary(false);
      setIsInputCollapsed(true);
    }
  }, [location.state]);

  const prevUserIdRef = useRef(user?.id || null);

  // Reset practice state when user logs out or switches account
  useEffect(() => {
    const currentUserId = user?.id || null;
    if (prevUserIdRef.current !== currentUserId) {
      prevUserIdRef.current = currentUserId;
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
      setRawQuestions(SAMPLE_QUESTIONS_TEXT);
      setRawAnswers(SAMPLE_ANSWERS_TEXT);
      setQuizItems([]);
      setSelections({});
      setShowSummary(false);
      setIsInputCollapsed(false);
    }
  }, [user?.id]);

  // Persist practice state to sessionStorage (cleared automatically when closing tab/browser)
  useEffect(() => {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ rawQuestions, rawAnswers, quizItems, selections, showSummary })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [rawQuestions, rawAnswers, quizItems, selections, showSummary]);

  const parsedPreview = useMemo(() => {
    const questions = parseQuestions(rawQuestions);
    const answerMap = parseAnswerKey(rawAnswers);

    const merged = questions.map((q, idx) => {
      const orderIndex = idx + 1;
      const correctKey = answerMap[q.number] || answerMap[orderIndex] || '';
      return { ...q, correctKey };
    });

    return {
      questions: merged,
      totalQuestions: merged.length,
      matchedAnswersCount: merged.filter((q) => Boolean(q.correctKey)).length,
    };
  }, [rawQuestions, rawAnswers]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileError('');
    setFileLoading(true);
    try {
      const text = await readQuizFileText(file);
      if (text) setRawQuestions(text);
    } catch (err) {
      setFileError(err.message || 'Không thể đọc file');
    } finally {
      setFileLoading(false);
    }
  };

  const handleStartQuiz = () => {
    if (parsedPreview.totalQuestions === 0) return;
    setQuizItems(parsedPreview.questions);
    setSelections({});
    setShowSummary(false);
    setIsInputCollapsed(true);
    setTimeout(() => {
      quizSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSelectOption = (question, optionKey) => {
    const isCorrect = question.correctKey ? optionKey === question.correctKey : false;
    setSelections((prev) => {
      const prevEntry = prev[question.id];
      return {
        ...prev,
        [question.id]: {
          selected: optionKey,
          isCorrect,
          hadWrongAttempt: (prevEntry?.hadWrongAttempt ?? false) || !isCorrect,
        },
      };
    });
  };

  const handleResetQuiz = () => {
    setSelections({});
    setShowSummary(false);
    quizSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleFinishQuiz = () => {
    setShowSummary(true);
    setTimeout(() => {
      summarySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleSaveToBank = async (e) => {
    e.preventDefault();
    setSavingToBank(true);
    setSaveMessage(null);
    try {
      await api.importExamSetJson({
        title: saveTitle.trim(),
        tags: saveTags,
        isPublic: savePublic,
        rawQuestionsText: rawQuestions,
        rawAnswersText: rawAnswers,
      });
      setSaveMessage({ type: 'success', text: 'Đã lưu bộ đề vào Kho đề thành công!' });
      setSaveTitle('');
      setSaveTags('');
      setTimeout(() => {
        setShowSaveModal(false);
        setSaveMessage(null);
      }, 1100);
    } catch (err) {
      setSaveMessage({ type: 'error', text: err.message || 'Không thể lưu đề vào kho' });
    } finally {
      setSavingToBank(false);
    }
  };

  const stats = useMemo(() => {
    const total = quizItems.length;
    if (total === 0) return { answered: 0, correct: 0, firstTryCorrect: 0, score10: 0 };

    let answered = 0;
    let correct = 0;
    let firstTryCorrect = 0;

    for (const q of quizItems) {
      const entry = selections[q.id];
      if (entry) {
        answered += 1;
        if (entry.isCorrect) {
          correct += 1;
          if (!entry.hadWrongAttempt) firstTryCorrect += 1;
        }
      }
    }

    return {
      answered,
      correct,
      firstTryCorrect,
      score10: Number(((correct / total) * 10).toFixed(2)),
    };
  }, [quizItems, selections]);

  const progressPercent = quizItems.length > 0 ? Math.round((stats.answered / quizItems.length) * 100) : 0;
  const grade = getGradeLabel(stats.score10);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Flash study - Ôn thi Trắc Nghiệm</h1>
          <p className="page-subtitle">
            Chọn đúng tích xanh, chọn sai báo đỏ &amp; cho phép chọn lại đến khi thuộc đáp án.
          </p>
        </div>
        {quizItems.length > 0 && (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setIsInputCollapsed((v) => !v)}
          >
            {isInputCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
            {isInputCollapsed ? 'Mở khung nhập đề' : 'Thu gọn khung nhập'}
          </button>
        )}
      </div>

      {/* Compact Input Card */}
      {!isInputCollapsed && (
        <section className="section-card">
          <div className="section-header">
            <h2 className="section-title">
              <ClipboardList size={18} color="var(--primary)" />
              Nhập tài liệu câu hỏi &amp; đáp án
            </h2>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={fileLoading}
                onClick={() => fileInputRef.current?.click()}
              >
                <FileUp size={15} />
                {fileLoading ? 'Đang đọc Word...' : 'Tải file Word'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setRawQuestions('');
                  setRawAnswers('');
                  setQuizItems([]);
                  setSelections({});
                  setShowSummary(false);
                  setIsInputCollapsed(false);
                }}
              >
                <Trash2 size={15} />
                Xoá
              </button>
            </div>
          </div>

          {fileError && (
            <div className="alert alert-error" style={{ marginTop: 12, marginBottom: 0 }}>
              {fileError}
            </div>
          )}
          <div className="input-grid">
            <div className="field-group">
              <label htmlFor="questions-input" className="field-label">
                Tài liệu câu hỏi (A, B, C, D)
              </label>
              <p className="field-hint">
                Mẫu đề: <code>Câu 1: Đề câu 1</code> rồi các dòng <code>A. Đáp án a</code>{' '}
                <code>B. Đáp án b</code> <code>C. Đáp án c</code> <code>D. Đáp án d</code>
              </p>
              <textarea
                id="questions-input"
                className="textarea"
                value={rawQuestions}
                onChange={(e) => setRawQuestions(e.target.value)}
                placeholder={`Ví dụ:\nCâu 1: Đề câu 1\nA. Đáp án a\nB. Đáp án b\nC. Đáp án c\nD. Đáp án d`}
              />
            </div>

            <div className="field-group">
              <label htmlFor="answers-input" className="field-label">
                <KeyRound size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Form nhập đáp án
              </label>
              <p className="field-hint">
                Mẫu đáp án: <code>1. C, 2. B</code> hoặc <code>1C 2B</code> hoặc <code>C B D A</code>.
              </p>
              <textarea
                id="answers-input"
                className="textarea"
                value={rawAnswers}
                onChange={(e) => setRawAnswers(e.target.value)}
                placeholder={`Ví dụ:\n1. C\n2. B\n3. D\n4. A\n5. B`}
              />
            </div>
          </div>

          <div className="input-footer">
            <div className="status-pills">
              <span className={`status-pill ${parsedPreview.totalQuestions > 0 ? 'ok' : ''}`}>
                Nhận diện: {parsedPreview.totalQuestions} câu
              </span>
              <span
                className={`status-pill ${
                  parsedPreview.totalQuestions > 0 &&
                  parsedPreview.matchedAnswersCount === parsedPreview.totalQuestions
                    ? 'ok'
                    : parsedPreview.matchedAnswersCount > 0
                      ? 'warn'
                      : ''
                }`}
              >
                Khớp đáp án: {parsedPreview.matchedAnswersCount}/{parsedPreview.totalQuestions}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={parsedPreview.totalQuestions === 0}
                onClick={() => {
                  if (!isAuthenticated) {
                    navigate('/auth', { state: { from: '/' } });
                    return;
                  }
                  setShowSaveModal(true);
                }}
              >
                <BookmarkPlus size={16} />
                Lưu vào Kho đề
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={parsedPreview.totalQuestions === 0}
                onClick={handleStartQuiz}
              >
                Bắt đầu làm bài
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Quiz Section */}
      {quizItems.length > 0 && (
        <section ref={quizSectionRef}>
          <div className="quiz-topbar">
            <div className="progress-wrap">
              <div className="progress-meta">
                <span>
                  Tiến độ: {stats.answered}/{quizItems.length} câu đã chọn
                </span>
                <span style={{ color: 'var(--success)' }}>
                  Đang đúng: {stats.correct}/{quizItems.length} câu
                </span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>

            <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetQuiz}>
              <RotateCcw size={15} />
              Làm lại
            </button>
          </div>

          <div className="question-list">
            {quizItems.map((q, index) => {
              const entry = selections[q.id];
              const isAnswered = Boolean(entry);
              const isCorrect = entry?.isCorrect ?? false;
              const cardClass = isAnswered
                ? isCorrect
                  ? 'question-card is-correct'
                  : 'question-card is-wrong'
                : 'question-card';

              return (
                <article key={q.id} className={cardClass}>
                  <div className="question-head">
                    <h3 className="question-title">
                      <span className="question-num">Câu {index + 1}:</span>
                      {q.question}
                    </h3>

                    {isAnswered && (
                      <span className={`question-badge ${isCorrect ? 'correct' : 'wrong'}`}>
                        {isCorrect ? (
                          <>
                            <CheckCircle2 size={14} /> Đúng
                          </>
                        ) : (
                          <>
                            <XCircle size={14} /> Sai
                          </>
                        )}
                      </span>
                    )}
                  </div>

                  {!q.correctKey && (
                    <p className="field-hint" style={{ color: 'var(--warning)', marginBottom: 10 }}>
                      Câu này chưa có đáp án trong form đáp án.
                    </p>
                  )}

                  <div className="options-grid">
                    {q.options.map((opt) => {
                      const isSelected = entry?.selected === opt.key;
                      let optClass = 'option-btn';
                      if (isSelected) {
                        optClass += isCorrect ? ' selected-correct' : ' selected-wrong';
                      }

                      return (
                        <button
                          key={opt.key}
                          type="button"
                          className={optClass}
                          onClick={() => handleSelectOption(q, opt.key)}
                        >
                          <span className="option-left">
                            <span className="option-key">{opt.key}</span>
                            <span>{opt.text}</span>
                          </span>

                          {isSelected && isCorrect && (
                            <CheckCircle2 size={18} color="#16a34a" style={{ flexShrink: 0 }} />
                          )}
                          {isSelected && !isCorrect && (
                            <XCircle size={18} color="#dc2626" style={{ flexShrink: 0 }} />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {isAnswered && !isCorrect && (
                    <div className="retry-hint">
                      <XCircle size={15} />
                      <span>Đáp án {entry.selected} chưa chính xác. Bạn hãy chọn lại đáp án khác!</span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <div className="finish-bar">
            <button type="button" className="btn btn-success btn-finish" onClick={handleFinishQuiz}>
              <Flag size={19} />
              Kết thúc &amp; Xem điểm
            </button>
          </div>

          {showSummary && (
            <div ref={summarySectionRef} className="summary-card">
              <div className="score-circle">
                <span className="score-value">{stats.score10}</span>
                <span className="score-max">/ 10 điểm</span>
              </div>

              <h2 style={{ margin: '0 0 6px', fontSize: '1.45rem' }}>
                Kết quả bài làm — <span style={{ color: grade.color }}>{grade.text}</span>
              </h2>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                Bạn đã trả lời đúng <strong>{stats.correct}</strong> trên tổng số{' '}
                <strong>{quizItems.length}</strong> câu hỏi.
              </p>

              <div className="summary-stats">
                <div className="stat-box">
                  <div className="stat-label">Số câu đúng</div>
                  <div className="stat-num" style={{ color: 'var(--success)' }}>
                    {stats.correct} / {quizItems.length}
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">Điểm thang 10</div>
                  <div className="stat-num" style={{ color: 'var(--primary)' }}>
                    {stats.score10} / 10
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">Đúng ngay lần đầu</div>
                  <div className="stat-num">
                    {stats.firstTryCorrect} / {quizItems.length}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" onClick={handleResetQuiz}>
                  <RotateCcw size={17} />
                  Làm lại từ đầu
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setIsInputCollapsed(false);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  Nhập đề mới
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Save to Bank Modal */}
      {showSaveModal && (
        <div className="modal-backdrop" onClick={() => setShowSaveModal(false)}>
          <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: '0 0 12px', fontSize: '1.2rem' }}>Lưu bộ đề vào Kho đề</h2>
            {saveMessage && (
              <div className={`alert ${saveMessage.type === 'error' ? 'alert-error' : 'alert-success'}`}>
                {saveMessage.text}
              </div>
            )}
            <form onSubmit={handleSaveToBank} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="field-group">
                <label className="field-label">Tên bộ đề *</label>
                <input
                  className="input"
                  required
                  value={saveTitle}
                  onChange={(e) => setSaveTitle(e.target.value)}
                  placeholder="Ví dụ: Đề ôn tập Mạng máy tính chương 1"
                />
              </div>
              <div className="field-group">
                <label className="field-label">Thẻ / Môn học (cách nhau dấu phẩy)</label>
                <input
                  className="input"
                  value={saveTags}
                  onChange={(e) => setSaveTags(e.target.value)}
                  placeholder="Ví dụ: Mạng máy tính, CNTT"
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowSaveModal(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingToBank}>
                  {savingToBank ? 'Đang lưu...' : 'Lưu vào Kho'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
