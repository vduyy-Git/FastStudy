import { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  FileText,
  FolderPlus,
  Play,
  Search,
  Timer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function ExamBankPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedTag, setSelectedTag] = useState('');

  // Upload/Create Modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadMode, setUploadMode] = useState('docx'); // 'docx' | 'text'
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [duration, setDuration] = useState(45);
  const [isPublic, setIsPublic] = useState(true);
  const [docxFile, setDocxFile] = useState(null);
  const [rawQuestionsText, setRawQuestionsText] = useState('');
  const [rawAnswersText, setRawAnswersText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Preview Modal
  const [previewExam, setPreviewExam] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const fetchExams = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listExamSets({ search: search.trim(), tag: selectedTag, limit: 24 });
      setExams(res.data || []);
    } catch (err) {
      setError(err.message || 'Không thể tải danh sách kho đề');
    } finally {
      setLoading(false);
    }
  }, [search, selectedTag]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchExams();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchExams]);

  const allTags = Array.from(new Set(exams.flatMap((e) => e.tags || []))).slice(0, 12);

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setUploadError('');
    setSubmitting(true);
    try {
      if (uploadMode === 'docx') {
        if (!docxFile) {
          setUploadError('Vui lòng chọn file Word (.docx)');
          setSubmitting(false);
          return;
        }
        const fd = new FormData();
        fd.append('file', docxFile);
        fd.append('title', title.trim());
        fd.append('description', description.trim());
        fd.append('tags', tags);
        fd.append('defaultDurationMinutes', String(duration));
        fd.append('isPublic', String(isPublic));
        fd.append('rawAnswersText', rawAnswersText);
        await api.importExamSetFormData(fd);
      } else {
        await api.importExamSetJson({
          title: title.trim(),
          description: description.trim(),
          tags,
          defaultDurationMinutes: Number(duration),
          isPublic,
          rawQuestionsText,
          rawAnswersText,
        });
      }

      setShowUploadModal(false);
      setTitle('');
      setDescription('');
      setTags('');
      setDocxFile(null);
      setRawQuestionsText('');
      setRawAnswersText('');
      fetchExams();
    } catch (err) {
      setUploadError(err.message || 'Tải đề lên thất bại');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartPractice = async (examId) => {
    try {
      const res = await api.getExamSetDetail(examId);
      navigate('/', { state: { examSet: res.data } });
    } catch (err) {
      setError(err.message || 'Không thể mở bộ đề');
    }
  };

  const handlePreview = async (examId) => {
    setPreviewLoading(true);
    try {
      const res = await api.getExamSetDetail(examId);
      setPreviewExam(res.data);
    } catch (err) {
      setError(err.message || 'Không thể xem chi tiết đề');
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDelete = async (examId) => {
    if (!window.confirm('Bạn có chắc muốn xóa bộ đề này khỏi kho đề?')) return;
    try {
      await api.deleteExamSet(examId);
      setExams((prev) => prev.filter((item) => item.id !== examId));
    } catch (err) {
      setError(err.message || 'Không thể xóa bộ đề');
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Kho Đề Trắc Nghiệm</h1>
          <p className="page-subtitle">
            Lưu trữ các bộ đề &amp; đáp án tải lên từ file Word (.docx) hoặc nhập text để ôn thi và thi thử.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowUploadModal(true)}>
          <FolderPlus size={18} />
          Tải đề mới lên Kho
        </button>
      </div>

      {/* Search & Filter */}
      <div className="bank-toolbar">
        <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            className="input"
            style={{ paddingLeft: 36 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm tên bộ đề..."
          />
        </div>
        {allTags.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className={`btn btn-sm ${selectedTag === '' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSelectedTag('')}
            >
              Tất cả
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`btn btn-sm ${selectedTag === tag ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setSelectedTag(tag === selectedTag ? '' : tag)}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="section-card" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
          Đang tải danh sách kho đề...
        </div>
      ) : exams.length === 0 ? (
        <div className="section-card" style={{ textAlign: 'center', padding: 40 }}>
          <FileText size={36} color="var(--text-muted)" style={{ marginBottom: 10 }} />
          <h3 style={{ margin: '0 0 6px' }}>Chưa có bộ đề nào trong kho</h3>
          <p style={{ margin: '0 0 16px', color: 'var(--text-muted)' }}>
            Hãy bấm &ldquo;Tải đề mới lên Kho&rdquo; để upload file Word (.docx) hoặc dán bộ đề đầu tiên của bạn.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => setShowUploadModal(true)}>
            <Upload size={16} />
            Tải đề lên ngay
          </button>
        </div>
      ) : (
        <div className="bank-grid">
          {exams.map((exam) => {
            const canDelete = user && (user.id === exam.author_id || user.role === 'admin');
            return (
              <article key={exam.id} className="bank-card">
                <div>
                  <h3>{exam.title}</h3>
                  {exam.description && (
                    <p style={{ margin: '0 0 8px', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                      {exam.description}
                    </p>
                  )}
                  <div className="status-pills" style={{ marginTop: 8 }}>
                    <span className="status-pill ok">{exam.question_count || 0} câu hỏi</span>
                    <span className="status-pill">{exam.default_duration_minutes} phút</span>
                    <span className="status-pill">{exam.attempt_count || 0} lượt làm</span>
                  </div>
                  {exam.tags?.length > 0 && (
                    <div className="tag-row">
                      {exam.tags.map((t) => (
                        <span key={t} className="tag-chip">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bank-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => handleStartPractice(exam.id)}
                  >
                    <Play size={14} />
                    Ôn thi ngay
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate(`/thi-thu/${exam.id}`)}
                  >
                    <Timer size={14} />
                    Thi thử
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handlePreview(exam.id)}
                    disabled={previewLoading}
                  >
                    <Eye size={14} />
                    Xem đề &amp; đáp án
                  </button>
                  {canDelete && (
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => handleDelete(exam.id)}
                      title="Xóa bộ đề"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload / Import Modal */}
      {showUploadModal && (
        <div className="modal-backdrop" onClick={() => setShowUploadModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem' }}>Tải đề mới lên Kho đề</h2>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowUploadModal(false)}>
                <X size={16} />
              </button>
            </div>

            {uploadError && <div className="alert alert-error">{uploadError}</div>}

            <div className="auth-tabs" style={{ marginBottom: 14 }}>
              <button
                type="button"
                className={`auth-tab ${uploadMode === 'docx' ? 'active' : ''}`}
                onClick={() => setUploadMode('docx')}
              >
                Upload file Word (.docx)
              </button>
              <button
                type="button"
                className={`auth-tab ${uploadMode === 'text' ? 'active' : ''}`}
                onClick={() => setUploadMode('text')}
              >
                Nhập văn bản (Text)
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="field-group">
                <label className="field-label">Tên bộ đề *</label>
                <input
                  className="input"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Đề thi thử Lập trình Web 2026"
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 12 }}>
                <div className="field-group">
                  <label className="field-label">Thẻ / Môn học (cách nhau dấu phẩy)</label>
                  <input
                    className="input"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="CNTT, React, JavaScript"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Thời gian (phút)</label>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    className="input"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  />
                </div>
              </div>

              {uploadMode === 'docx' ? (
                <div className="field-group">
                  <label className="field-label">Chọn file Word (.docx) *</label>
                  <input
                    type="file"
                    accept=".docx"
                    className="input"
                    onChange={(e) => setDocxFile(e.target.files?.[0] || null)}
                  />
                </div>
              ) : (
                <div className="field-group">
                  <label className="field-label">Nội dung câu hỏi (A, B, C, D) *</label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 150 }}
                    required
                    value={rawQuestionsText}
                    onChange={(e) => setRawQuestionsText(e.target.value)}
                    placeholder={`Câu 1: Đề câu 1\nA. Đáp án a\nB. Đáp án b\nC. Đáp án c\nD. Đáp án d`}
                  />
                </div>
              )}

              <div className="field-group">
                <label className="field-label">Bảng đáp án (1. A, 2. B hoặc A B C D)</label>
                <textarea
                  className="textarea"
                  style={{ minHeight: 90 }}
                  value={rawAnswersText}
                  onChange={(e) => setRawAnswersText(e.target.value)}
                  placeholder={`1. C\n2. B\n3. D`}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem' }}>
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                Công khai bộ đề trong Kho đề
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowUploadModal(false)}>
                  Hủy
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Đang xử lý...' : 'Lưu vào Kho đề'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Questions & Answers Modal */}
      {previewExam && (
        <div className="modal-backdrop" onClick={() => setPreviewExam(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="section-header" style={{ marginBottom: 14 }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.2rem' }}>{previewExam.title}</h2>
                <p className="field-hint">{previewExam.questions?.length || 0} câu hỏi</p>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setPreviewExam(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="question-list">
              {previewExam.questions?.map((q, idx) => (
                <div key={q.id} className="question-card" style={{ padding: 14 }}>
                  <p className="question-title" style={{ marginBottom: 8 }}>
                    <span className="question-num">Câu {idx + 1}:</span>
                    {q.content}
                  </p>
                  <div className="options-grid">
                    {q.options?.map((opt) => (
                      <div
                        key={opt.id}
                        className={`option-btn ${opt.is_correct ? 'selected-correct' : ''}`}
                        style={{ cursor: 'default' }}
                      >
                        <span className="option-left">
                          <span className="option-key">{opt.key}</span>
                          <span>{opt.content}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
