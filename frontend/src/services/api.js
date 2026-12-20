const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

const TOKEN_KEY = 'faststudy_access_token';
const GUEST_TOKEN_KEY = 'faststudy_guest_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getStoredGuestToken() {
  return localStorage.getItem(GUEST_TOKEN_KEY) || '';
}

export function setStoredGuestToken(token) {
  if (token) localStorage.setItem(GUEST_TOKEN_KEY, token);
  else localStorage.removeItem(GUEST_TOKEN_KEY);
}

export class ApiClientError extends Error {
  constructor(message, { statusCode = 500, errorCode = 'UNKNOWN_ERROR', errors = null } = {}) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.errors = errors;
  }
}

async function request(path, options = {}) {
  const { method = 'GET', body, headers = {}, isFormData = false } = options;

  const finalHeaders = { ...headers };
  const token = getStoredToken();
  const guestToken = getStoredGuestToken();

  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (guestToken) finalHeaders['x-guest-token'] = guestToken;
  if (!isFormData && body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: finalHeaders,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError('Không thể kết nối tới máy chủ Backend. Vui lòng kiểm tra server.', {
      statusCode: 0,
      errorCode: 'NETWORK_ERROR',
    });
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new ApiClientError('Phản hồi từ máy chủ không hợp lệ', {
      statusCode: response.status,
      errorCode: 'INVALID_RESPONSE',
    });
  }

  if (!response.ok || payload?.success === false) {
    throw new ApiClientError(payload?.message || 'Đã có lỗi xảy ra', {
      statusCode: payload?.statusCode || response.status,
      errorCode: payload?.errorCode || 'REQUEST_FAILED',
      errors: payload?.errors || null,
    });
  }

  return payload;
}

export const api = {
  // Auth
  register: (data) => request('/auth/register', { method: 'POST', body: data }),
  login: (data) => request('/auth/login', { method: 'POST', body: data }),
  loginWithGoogle: (idToken) => request('/auth/google', { method: 'POST', body: { idToken } }),
  getMe: () => request('/auth/me'),
  createGuestSession: () => request('/auth/guest-sessions', { method: 'POST' }),

  // Exam Sets (Kho đề)
  listExamSets: ({ page = 1, limit = 12, search = '', tag = '' } = {}) => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search) params.set('search', search);
    if (tag) params.set('tag', tag);
    return request(`/exam-sets?${params.toString()}`);
  },
  getExamSetDetail: (id) => request(`/exam-sets/${id}`),
  extractWordText: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/exam-sets/extract-word', { method: 'POST', body: fd, isFormData: true });
  },
  importExamSetFormData: (formData) =>
    request('/exam-sets/import', { method: 'POST', body: formData, isFormData: true }),
  importExamSetJson: (data) => request('/exam-sets/import', { method: 'POST', body: data }),
  deleteExamSet: (id) => request(`/exam-sets/${id}`, { method: 'DELETE' }),

  // Attempts (Ôn thi / Thi thử)
  startAttempt: (examSetId, mode) => request('/attempts', { method: 'POST', body: { examSetId, mode } }),
  answerQuestion: (attemptId, questionId, selectedKey) =>
    request(`/attempts/${attemptId}/answers`, { method: 'PUT', body: { questionId, selectedKey } }),
  submitAttempt: (attemptId) => request(`/attempts/${attemptId}/submit`, { method: 'POST' }),
  getAttemptDetail: (attemptId) => request(`/attempts/${attemptId}`),
  getMyHistory: () => request('/attempts/history/me'),
  getMyWrongQuestions: (limit = 20) => request(`/attempts/wrong-questions/me?limit=${limit}`),

  // Flashcards - Học tiếng Nhật
  getFlashcardBatch: (category, level) =>
    request(`/flashcards/batch?category=${encodeURIComponent(category)}&level=${encodeURIComponent(level)}`),
  recordFlashcardProgress: (flashcardId, remembered) =>
    request('/flashcards/progress', { method: 'POST', body: { flashcardId, remembered } }),
  getFlashcardReviewSummary: () => request('/flashcards/review/summary'),
  getFlashcardReviewCards: (category) =>
    request(`/flashcards/review?category=${encodeURIComponent(category)}`),
  reviewFlashcard: (flashcardId, remembered) =>
    request(`/flashcards/review/${encodeURIComponent(flashcardId)}`, {
      method: 'POST',
      body: { remembered },
    }),
};
