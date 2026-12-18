/**
 * Splits a single line if it contains multiple inline options like:
 * "A. Option 1   B. Option 2   C. Option 3   D. Option 4"
 */
function splitInlineOptions(line) {
  const markerRegex = /(?:^|\s)([A-Da-d])[.):-]\s+/g;
  const matches = [...line.matchAll(markerRegex)];
  if (matches.length <= 1) {
    return [line];
  }

  const parts = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index + (matches[i][0].startsWith(' ') || matches[i][0].startsWith('\t') ? 1 : 0);
    const end = i + 1 < matches.length ? matches[i + 1].index : line.length;
    const chunk = line.slice(start, end).trim();
    if (chunk) parts.push(chunk);
  }
  return parts;
}

const QUESTION_PREFIX_RE = /^(?:(?:Câu|Bài|Question|Q)\s*(\d+)\s*[:.)-]?|(\d+)\s*[.):-])\s*(.*)$/i;
const OPTION_PREFIX_RE = /^([A-Da-d])\s*[.):-]\s*(.*)$/;

/**
 * Parses raw text containing multiple-choice questions (A, B, C, D) into structured objects.
 * @param {string} rawText
 * @returns {Array<{ id: number, number: number, question: string, options: Array<{ key: string, text: string }> }>}
 */
export function parseQuestions(rawText) {
  if (!rawText || !rawText.trim()) return [];

  const rawLines = rawText.replace(/\r\n/g, '\n').split('\n');
  const lines = [];
  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }
    const split = splitInlineOptions(trimmed);
    lines.push(...split);
  }

  const questions = [];
  let current = null;
  let lastOption = null;

  const pushCurrent = () => {
    if (current && current.question.trim() && current.options.length >= 2) {
      questions.push({
        id: questions.length + 1,
        number: current.number ?? questions.length + 1,
        question: current.question.trim(),
        options: current.options.map((opt) => ({
          key: opt.key.toUpperCase(),
          text: opt.text.trim(),
        })),
      });
    }
    current = null;
    lastOption = null;
  };

  for (const line of lines) {
    if (!line) {
      // Blank lines frequently appear between options (A, B, C, D) in Word (.docx) exports.
      // Do not finalize the question here; the next question header or non-option text will close it.
      continue;
    }

    const optMatch = line.match(OPTION_PREFIX_RE);
    if (optMatch && current) {
      const key = optMatch[1].toUpperCase();
      const text = optMatch[2] || '';
      const optionObj = { key, text };
      current.options.push(optionObj);
      lastOption = optionObj;
      continue;
    }

    const qMatch = line.match(QUESTION_PREFIX_RE);
    if (qMatch) {
      // Start a new question
      if (current) {
        pushCurrent();
      }
      const num = parseInt(qMatch[1] || qMatch[2], 10);
      const stem = qMatch[3] || '';
      current = {
        number: Number.isNaN(num) ? null : num,
        question: stem,
        options: [],
      };
      lastOption = null;
      continue;
    }

    // Plain line without explicit "Câu X:" prefix
    if (!current) {
      current = {
        number: null,
        question: line,
        options: [],
      };
      lastOption = null;
    } else if (current.options.length >= 2) {
      // Previous question already has options; a plain text line starts a new question
      pushCurrent();
      current = {
        number: null,
        question: line,
        options: [],
      };
      lastOption = null;
    } else if (lastOption) {
      lastOption.text += ` ${line}`;
    } else {
      current.question += (current.question ? '\n' : '') + line;
    }
  }

  pushCurrent();
  return questions;
}

/**
 * Parses an answer key string in flexible formats:
 * - "A B C D" or "A, B, C, D" or newline-separated
 * - "1. A, 2. B, 3. C" or "1A 2B 3C" or "Câu 1: A"
 * - "ABCD" (continuous letters)
 *
 * @param {string} rawAnswers
 * @returns {Record<number, string>} Map of 1-based question index -> 'A' | 'B' | 'C' | 'D'
 */
export function parseAnswerKey(rawAnswers) {
  if (!rawAnswers || !rawAnswers.trim()) return {};

  const trimmed = rawAnswers.trim();
  const numberedMap = {};
  let foundNumbered = false;

  // Try numbered patterns: "Câu 1: A", "1. A", "1) A", "1-A", "1A"
  const numberedRegex = /(?:Câu|Bài|Question|Q)?\s*(\d+)\s*[:.)-]?\s*([A-Da-d])(?![A-Za-zÀ-ỹ])/gi;
  let match;
  while ((match = numberedRegex.exec(trimmed)) !== null) {
    const idx = parseInt(match[1], 10);
    const ans = match[2].toUpperCase();
    if (!Number.isNaN(idx) && idx > 0) {
      numberedMap[idx] = ans;
      foundNumbered = true;
    }
  }

  if (foundNumbered) {
    return numberedMap;
  }

  // Try continuous string of A-D (e.g., "ABCDABCD")
  const compact = trimmed.replace(/\s+/g, '');
  if (/^[A-Da-d]+$/.test(compact) && compact.length > 1) {
    const map = {};
    for (let i = 0; i < compact.length; i++) {
      map[i + 1] = compact[i].toUpperCase();
    }
    return map;
  }

  // Fallback: extract standalone A-D tokens separated by spaces, commas, semicolons, etc.
  const tokens = trimmed.match(/\b([A-Da-d])\b/gi) || [];
  const sequentialMap = {};
  tokens.forEach((tok, idx) => {
    sequentialMap[idx + 1] = tok.toUpperCase();
  });
  return sequentialMap;
}
