import crypto from 'node:crypto';
import mammoth from 'mammoth';
import { withTransaction } from '../../config/db.js';
import { BadRequestException, ForbiddenException, NotFoundException } from '../../exceptions/AppError.js';
import { parseAnswerKey, parseQuestions } from '../../utils/quizParser.js';
import { examSetsRepository } from './examSets.repository.js';

export const examSetsService = {
  async listExamSets(filters, user) {
    return examSetsRepository.list({
      ...filters,
      userId: user?.id || null,
    });
  },

  async getExamSetDetail(examSetId, user) {
    const examSet = await examSetsRepository.findByIdWithQuestions(examSetId);
    if (!examSet) {
      throw new NotFoundException('Không tìm thấy bộ đề trắc nghiệm');
    }
    if (!examSet.is_public && examSet.author_id && examSet.author_id !== user?.id && user?.role !== 'admin') {
      throw new ForbiddenException('Bạn không có quyền truy cập bộ đề riêng tư này');
    }
    return examSet;
  },

  async extractWordText(file) {
    if (!file) {
      throw new BadRequestException('Vui lòng chọn file Word (.docx)');
    }
    const extracted = await mammoth.extractRawText({ buffer: file.buffer });
    const rawText = (extracted.value || '').trim();
    if (!rawText) {
      throw new BadRequestException('Không tìm thấy nội dung văn bản trong file Word này');
    }
    return {
      fileName: file.originalname,
      rawText,
    };
  },

  async importExamSet({ body, file, user }) {
    let rawQuestionsText = body.rawQuestionsText || '';
    let sourceType = 'raw_text';
    let fileName = null;
    let fileChecksum = null;

    if (file) {
      sourceType = 'word_docx';
      fileName = file.originalname;
      fileChecksum = crypto.createHash('sha256').update(file.buffer).digest('hex');
      const extracted = await mammoth.extractRawText({ buffer: file.buffer });
      rawQuestionsText = extracted.value || '';
    }

    if (!rawQuestionsText.trim()) {
      throw new BadRequestException('Nội dung câu hỏi không được để trống');
    }

    const parsedQuestions = parseQuestions(rawQuestionsText);
    if (parsedQuestions.length === 0) {
      throw new BadRequestException(
        'Không nhận diện được câu hỏi trắc nghiệm hợp lệ (cần có ít nhất 2 lựa chọn A/B/C/D cho mỗi câu)'
      );
    }

    const answerMap = parseAnswerKey(body.rawAnswersText || '');
    const enrichedQuestions = parsedQuestions.map((q) => {
      const correctKey = answerMap[q.number] || answerMap[q.orderIndex] || '';
      return {
        ...q,
        options: q.options.map((opt) => ({
          ...opt,
          isCorrect: Boolean(correctKey && opt.key === correctKey),
        })),
      };
    });

    const created = await withTransaction((client) =>
      examSetsRepository.createExamSetWithQuestions(client, {
        authorId: user?.id || null,
        title: body.title,
        description: body.description,
        tags: body.tags,
        defaultDurationMinutes: body.defaultDurationMinutes,
        isPublic: body.isPublic,
        shuffleQuestions: body.shuffleQuestions,
        shuffleOptions: body.shuffleOptions,
        importSource: {
          sourceType,
          fileName,
          fileChecksum,
          rawQuestionsText,
          rawAnswersText: body.rawAnswersText || '',
        },
        parsedQuestions: enrichedQuestions,
      })
    );

    return examSetsRepository.findByIdWithQuestions(created.id);
  },

  async deleteExamSet(examSetId, user) {
    const existing = await examSetsRepository.findOwnerById(examSetId);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy bộ đề để xóa');
    }
    if (existing.author_id !== user.id && user.role !== 'admin') {
      throw new ForbiddenException('Chỉ tác giả hoặc quản trị viên mới có quyền xóa bộ đề này');
    }
    await examSetsRepository.deleteById(examSetId);
  },
};
