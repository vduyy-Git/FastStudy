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
    lines.push(...splitInlineOptions(trimmed));
  }

  const questions = [];
  let current = null;
  let lastOption = null;

  const pushCurrent = () => {
    if (current && current.question.trim() && current.options.length >= 2) {
      questions.push({
        orderIndex: questions.length + 1,
        number: current.number ?? questions.length + 1,
        content: current.question.trim(),
        options: current.options.map((opt, idx) => ({
          key: opt.key.toUpperCase(),
          content: opt.text.trim(),
          orderIndex: idx + 1,
        })),
      });
    }
    current = null;
    lastOption = null;
  };

  for (const line of lines) {
    if (!line) {
      // Blank lines frequently appear between options (A, B, C, D) in Word (.docx) exports.
      continue;
    }

    const optMatch = line.match(OPTION_PREFIX_RE);
    if (optMatch && current) {
      const optionObj = { key: optMatch[1].toUpperCase(), text: optMatch[2] || '' };
      current.options.push(optionObj);
      lastOption = optionObj;
      continue;
    }

    const qMatch = line.match(QUESTION_PREFIX_RE);
    if (qMatch) {
      if (current) pushCurrent();
      const num = parseInt(qMatch[1] || qMatch[2], 10);
      current = {
        number: Number.isNaN(num) ? null : num,
        question: qMatch[3] || '',
        options: [],
      };
      lastOption = null;
      continue;
    }

    if (!current) {
      current = { number: null, question: line, options: [] };
      lastOption = null;
    } else if (current.options.length >= 2) {
      pushCurrent();
      current = { number: null, question: line, options: [] };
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

export function parseAnswerKey(rawAnswers) {
  if (!rawAnswers || !rawAnswers.trim()) return {};

  const trimmed = rawAnswers.trim();
  const numberedMap = {};
  let foundNumbered = false;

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

  if (foundNumbered) return numberedMap;

  const compact = trimmed.replace(/\s+/g, '');
  if (/^[A-Da-d]+$/.test(compact) && compact.length > 1) {
    const map = {};
    for (let i = 0; i < compact.length; i++) {
      map[i + 1] = compact[i].toUpperCase();
    }
    return map;
  }

  const tokens = trimmed.match(/\b([A-Da-d])\b/gi) || [];
  const sequentialMap = {};
  tokens.forEach((tok, idx) => {
    sequentialMap[idx + 1] = tok.toUpperCase();
  });
  return sequentialMap;
}
