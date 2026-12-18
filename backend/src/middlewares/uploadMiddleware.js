import multer from 'multer';
import { BadRequestException } from '../exceptions/AppError.js';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const storage = multer.memoryStorage();

export const uploadDocx = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const isDocx =
      file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      file.originalname.toLowerCase().endsWith('.docx');

    if (!isDocx) {
      return cb(new BadRequestException('Chỉ hỗ trợ upload file Word định dạng .docx'));
    }
    cb(null, true);
  },
});
