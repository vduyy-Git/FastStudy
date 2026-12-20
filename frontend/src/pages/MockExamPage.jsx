import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flag,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SAMPLE_ANSWERS_TEXT, SAMPLE_QUESTIONS_TEXT } from '../data/sampleQuiz';
import { api } from '../services/api';
import { parseAnswerKey, parseQuestions } from '../utils/quizParser';
import { readQuizFileText } from '../utils/readQuizFile';

function formatTimer(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getGradeLabel(score10) {
  if (score10 >= 9) return { text: 'Xuất sắc!', color: '#16a34a' };
  if (score10 >= 8) return { text: 'Giỏi!', color: '#2563eb' };
  if (score10 >= 6.5) return { text: 'Khá!', color: '#4f46e5' };
  if (score10 >= 5) return { text: 'Trung bình', color: '#d97706' };
  return { text: 'Cần ôn tập thêm', color: '#dc2626' };
}

function shuffleArray(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function MockExamPage() {
  const { examId } = useParams();
  const { ensureGuestSession } = useAuth();

  const [availableExams, setAvailableExams] = useState([]);
  const [selectedExamId, setSelectedExamId] = useState(examId || 'sample');
  const [customFileText, setCustomFileText] = useState('');
  const [customFileName, setCustomFileName] = useState('');
  const [customAnswersText, setCustomAnswersText] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);

  // Active exam state: 'setup' | 'running' | 'submitted'
  const [phase, setPhase] = useState('setup');
  const [examTitle, setExamTitle] = useState('Đề thi thử mẫu');
  const [questions, setQuestions] = useState([]);
  const [selections, setSelections] = useState({});
  const [flaggedIds, setFlaggedIds] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [attemptId, setAttemptId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const questionRefs = useRef({});

  // Load exam list from Kho đề
  useEffect(() => {
    api
      .listExamSets({ limit: 50 })
      .then((res) => {
        const list = res.data || [];
        setAvailableExams(list);
        if (examId) {
          const matched = list.find((ex) => ex.id === examId);
          if (matched?.default_duration_minutes) {
            setDurationMinutes(matched.default_duration_minutes);
          }
        }
      })
      .catch(() => {
        // Offline or backend not running -> sample exam still works
      });
  }, [examId]);

  const handleSelectExamChange = (nextId) => {
    setSelectedExamId(nextId);
    const matched = availableExams.find((ex) => ex.id === nextId);
    if (matched?.default_duration_minutes) {
      setDurationMinutes(matched.default_duration_minutes);
    }
  };

  const handleSubmitExam = async () => {
    if (phase !== 'running') return;
    setPhase('submitted');
    if (attemptId) {
      try {
        await api.submitAttempt(attemptId);
      } catch {
        // Ignore network error on submit; local review still works
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Countdown timer: auto-submits when secondsLeft reaches 0
  useEffect(() => {
    if (phase !== 'running') return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === 'running' && secondsLeft === 0) {
      handleSubmitExam();
    }
  });

  const handleStartExam = async () => {
    setError('');
    setLoading(true);
    try {
      let loadedQuestions = [];
      let loadedTitle = 'Đề thi thử mẫu';
      let effectiveMinutes = Math.max(1, Number(durationMinutes) || 15);
      let nextAttemptId = null;

      if (selectedExamId === 'sample') {
        const parsed = parseQuestions(SAMPLE_QUESTIONS_TEXT);
        const ansMap = parseAnswerKey(SAMPLE_ANSWERS_TEXT);
        loadedQuestions = parsed.map((q, idx) => ({
          id: String(q.id),
          question: q.question,
          options: q.options,
          correctKey: ansMap[q.number] || ansMap[idx + 1] || '',
        }));
      } else if (selectedExamId === 'upload') {
        const parsed = parseQuestions(customFileText);
        const ansMap = parseAnswerKey(customAnswersText);
        loadedTitle = customFileName ? `Thi thử: ${customFileName}` : 'Đề thi thử tải lên';
        loadedQuestions = parsed.map((q, idx) => ({
          id: String(q.id),
          question: q.question,
          options: q.options,
          correctKey: ansMap[q.number] || ansMap[idx + 1] || '',
        }));
      } else {
        const detailRes = await api.getExamSetDetail(selectedExamId);
        const exam = detailRes.data;
        loadedTitle = exam.title;
        if (exam.default_duration_minutes) {
          effectiveMinutes = exam.default_duration_minutes;
          setDurationMinutes(exam.default_duration_minutes);
        }
        loadedQuestions = (exam.questions || []).map((q) => {
          const correctOpt = q.options.find((o) => o.is_correct);
          return {
            id: q.id,
            question: q.content,
            options: q.options.map((o) => ({ key: o.key, text: o.content })),
            correctKey: correctOpt ? correctOpt.key : '',
          };
        });

        try {
          await ensureGuestSession();
          const attemptRes = await api.startAttempt(selectedExamId, 'exam');
          nextAttemptId = attemptRes.data?.attempt?.id || null;
        } catch {
          // Proceed locally even if attempt API fails
        }
      }

      if (loadedQuestions.length === 0) {
        setError('Bộ đề này chưa có câu hỏi nào.');
        setLoading(false);
        return;
      }

      const finalQuestions = shuffleQuestions ? shuffleArray(loadedQuestions) : loadedQuestions;
      setExamTitle(loadedTitle);
      setQuestions(finalQuestions);
      setSelections({});
      setFlaggedIds({});
      setAttemptId(nextAttemptId);
      setSecondsLeft(effectiveMinutes * 60);
      setPhase('running');
    } catch (err) {
      setError(err.message || 'Không thể bắt đầu bài thi thử');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectOption = async (questionId, optionKey) => {
    if (phase !== 'running') return;
    setSelections((prev) => ({ ...prev, [questionId]: optionKey }));
    if (attemptId) {
      api.answerQuestion(attemptId, questionId, optionKey).catch(() => {});
    }
  };

  const toggleFlag = (questionId) => {
    setFlaggedIds((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  const stats = useMemo(() => {
    const total = questions.length;
    if (total === 0) return { answered: 0, correct: 0, score10: 0 };
    let answered = 0;
    let correct = 0;
    for (const q of questions) {
      const sel = selections[q.id];
      if (sel) {
        answered += 1;
        if (q.correctKey && sel === q.correctKey) correct += 1;
      }
    }
    return {
      answered,
      correct,
      score10: Number(((correct / total) * 10).toFixed(2)),
    };
  }, [questions, selections]);

  const grade = getGradeLabel(stats.score10);

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {phase === 'setup' ? 'Thi Thử Trắc Nghiệm' : `Bài thi: ${examTitle}`}
          </h1>
          {phase === 'setup' && (
            <p className="page-subtitle">
              Làm bài tính giờ, không hiện đáp án trước khi nộp bài, chấm điểm thang 10 và xem lại chi tiết.
            </p>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {phase === 'setup' && (
        <div className="section-card" style={{ maxWidth: 640 }}>
          <h2 className="section-title" style={{ marginBottom: 16 }}>
            <Clock size={18} color="var(--primary)" />
            Thiết lập phòng thi thử
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="field-group">
              <label className="field-label">Chọn bộ đề</label>
              <select
                className="select"
                value={selectedExamId}
                onChange={(e) => handleSelectExamChange(e.target.value)}
              >
                <option value="sample">Đề thi thử mẫu (5 câu)</option>
                <option value="upload">Tải đề từ file Word (.docx)</option>
                {availableExams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} ({ex.question_count} câu)
                  </option>
                ))}
              </select>
            </div>

            {selectedExamId === 'upload' && (
              <>
                <div className="field-group">
                  <label className="field-label">Chọn file Word (.docx) *</label>
                  <input
                    type="file"
                    accept=".docx"
                    className="input"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setError('');
                      setLoading(true);
                      try {
                        const text = await readQuizFileText(file);
                        setCustomFileText(text);
                        setCustomFileName(file.name);
                      } catch (err) {
                        setError(err.message || 'Không thể đọc file Word');
                      } finally {
                        setLoading(false);
                      }
                    }}
                  />
                  {customFileName && (
                    <p className="field-hint" style={{ color: 'var(--success)' }}>
                      Đã đọc: {customFileName} ({parseQuestions(customFileText).length} câu hỏi)
                    </p>
                  )}
                </div>
                <div className="field-group">
                  <label className="field-label">Bảng đáp án (1. A, 2. B hoặc A B C D)</label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 90 }}
                    value={customAnswersText}
                    onChange={(e) => setCustomAnswersText(e.target.value)}
                    placeholder={`Ví dụ:\n1. C\n2. B\n3. D`}
                  />
                </div>
              </>
            )}

            <div className="field-group">
              <label className="field-label">Thời gian làm bài (phút)</label>
              <input
                type="number"
                min={1}
                max={300}
                className="input"
                value={durationMinutes}
                disabled={selectedExamId !== 'sample' && selectedExamId !== 'upload'}
                onChange={(e) => setDurationMinutes(Math.max(1, Number(e.target.value) || 1))}
              />
              {selectedExamId !== 'sample' && selectedExamId !== 'upload' && (
                <p className="field-hint">
                  Tự động lấy đúng thời gian đã cài đặt của bộ đề ({durationMinutes} phút).
                </p>
              )}
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.92rem' }}>
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
              />
              Trộn thứ tự câu hỏi ngẫu nhiên
            </label>

            <div style={{ paddingTop: 8 }}>
              <button type="button" className="btn btn-primary" onClick={handleStartExam} disabled={loading}>
                <Play size={17} />
                {loading ? 'Đang tải đề...' : 'Bắt đầu thi thử'}
              </button>
            </div>
          </div>
        </div>
      )}

      {phase !== 'setup' && (
        <>
          {phase === 'submitted' && (
            <div className="summary-card" style={{ marginTop: 0, marginBottom: 22 }}>
              <div className="score-circle">
                <span className="score-value">{stats.score10}</span>
                <span className="score-max">/ 10 điểm</span>
              </div>
              <h2 style={{ margin: '0 0 6px', fontSize: '1.45rem' }}>
                {examTitle} — <span style={{ color: grade.color }}>{grade.text}</span>
              </h2>
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>
                Đúng <strong>{stats.correct}</strong> / <strong>{questions.length}</strong> câu hỏi.
              </p>

              <div className="summary-stats">
                <div className="stat-box">
                  <div className="stat-label">Số câu đúng</div>
                  <div className="stat-num" style={{ color: 'var(--success)' }}>
                    {stats.correct} / {questions.length}
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">Điểm thang 10</div>
                  <div className="stat-num" style={{ color: 'var(--primary)' }}>
                    {stats.score10} / 10
                  </div>
                </div>
                <div className="stat-box">
                  <div className="stat-label">Đã trả lời</div>
                  <div className="stat-num">
                    {stats.answered} / {questions.length}
                  </div>
                </div>
              </div>

              <button type="button" className="btn btn-primary" onClick={() => setPhase('setup')}>
                <RotateCcw size={16} />
                Thi đề khác
              </button>
            </div>
          )}

          <div className="exam-layout">
            {/* Questions List */}
            <div className="question-list">
              {questions.map((q, idx) => {
                const selectedKey = selections[q.id];
                const isSubmitted = phase === 'submitted';
                const isCorrect = isSubmitted && q.correctKey && selectedKey === q.correctKey;
                const isWrong = isSubmitted && selectedKey && q.correctKey && selectedKey !== q.correctKey;

                const cardClass = isSubmitted
                  ? isCorrect
                    ? 'question-card is-correct'
                    : isWrong || !selectedKey
                      ? 'question-card is-wrong'
                      : 'question-card'
                  : 'question-card';

                return (
                  <article
                    key={q.id}
                    ref={(el) => {
                      questionRefs.current[q.id] = el;
                    }}
                    className={cardClass}
                  >
                    <div className="question-head">
                      <h3 className="question-title">
                        <span className="question-num">Câu {idx + 1}:</span>
                        {q.question}
                      </h3>

                      {phase === 'running' ? (
                        <button
                          type="button"
                          className={`btn btn-sm ${flaggedIds[q.id] ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => toggleFlag(q.id)}
                          title="Đánh dấu xem lại"
                        >
                          <Flag size={14} />
                        </button>
                      ) : (
                        <span className={`question-badge ${isCorrect ? 'correct' : 'wrong'}`}>
                          {isCorrect ? (
                            <>
                              <CheckCircle2 size={14} /> Đúng
                            </>
                          ) : (
                            <>
                              <XCircle size={14} /> {selectedKey ? 'Sai' : 'Bỏ trống'}
                            </>
                          )}
                        </span>
                      )}
                    </div>

                    <div className="options-grid">
                      {q.options.map((opt) => {
                        const isSelected = selectedKey === opt.key;
                        let optClass = 'option-btn';

                        if (phase === 'running' && isSelected) {
                          optClass += ' selected-neutral';
                        } else if (isSubmitted) {
                          if (opt.key === q.correctKey) {
                            optClass += ' selected-correct';
                          } else if (isSelected && opt.key !== q.correctKey) {
                            optClass += ' selected-wrong';
                          }
                        }

                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={isSubmitted}
                            className={optClass}
                            onClick={() => handleSelectOption(q.id, opt.key)}
                          >
                            <span className="option-left">
                              <span className="option-key">{opt.key}</span>
                              <span>{opt.text}</span>
                            </span>
                            {isSubmitted && opt.key === q.correctKey && (
                              <CheckCircle2 size={18} color="#16a34a" style={{ flexShrink: 0 }} />
                            )}
                            {isSubmitted && isSelected && opt.key !== q.correctKey && (
                              <XCircle size={18} color="#dc2626" style={{ flexShrink: 0 }} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Right Sidebar: Timer & Question Palette */}
            <aside className="palette-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>Thời gian còn lại</span>
                <span className={`timer-badge ${secondsLeft <= 60 ? 'urgent' : ''}`}>
                  <Clock size={16} />
                  {formatTimer(secondsLeft)}
                </span>
              </div>

              <div className="palette-grid">
                {questions.map((q, idx) => {
                  const isAnswered = Boolean(selections[q.id]);
                  const isFlagged = Boolean(flaggedIds[q.id]);
                  return (
                    <button
                      key={q.id}
                      type="button"
                      className={`palette-num ${isFlagged ? 'flagged' : isAnswered ? 'answered' : ''}`}
                      onClick={() =>
                        questionRefs.current[q.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                      }
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <p className="field-hint" style={{ marginBottom: 14 }}>
                Đã chọn: <strong>{stats.answered}</strong> / {questions.length} câu
              </p>

              {phase === 'running' && (
                <button
                  type="button"
                  className="btn btn-success"
                  style={{ width: '100%' }}
                  onClick={handleSubmitExam}
                >
                  <Flag size={17} />
                  Nộp bài thi
                </button>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
