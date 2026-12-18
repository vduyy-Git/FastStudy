import { api } from '../services/api';

/**
 * Reads a .docx, .txt, or .md file into raw quiz text.
 * .docx is extracted via backend mammoth; .txt/.md is read locally.
 */
export async function readQuizFileText(file) {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.docx')) {
    const res = await api.extractWordText(file);
    return res.data?.rawText || '';
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      resolve(typeof event.target?.result === 'string' ? event.target.result : '');
    };
    reader.onerror = () => reject(new Error('Không thể đọc nội dung file'));
    reader.readAsText(file, 'UTF-8');
  });
}
