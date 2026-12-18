import { withTransaction } from '../../config/db.js';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '../../exceptions/AppError.js';
import { authRepository } from '../auth/auth.repository.js';
import { examSetsRepository } from '../exam-sets/examSets.repository.js';
import { attemptsRepository } from './attempts.repository.js';

async function resolveOwner({ user, guestToken }) {
  if (user?.id) {
    return { userId: user.id, guestSessionId: null };
  }
  if (guestToken) {
    const guest = await authRepository.findGuestByToken(guestToken);
    if (!guest) {
      throw new UnauthorizedException('Phiên làm bài khách (guest token) không hợp lệ');
    }
    return { userId: null, guestSessionId: guest.id };
  }
  throw new UnauthorizedException('Vui lòng đăng nhập hoặc cung cấp x-guest-token để làm bài');
}

function assertAttemptOwnership(attempt, owner) {
  const sameUser = owner.userId && attempt.user_id === owner.userId;
  const sameGuest = owner.guestSessionId && attempt.guest_session_id === owner.guestSessionId;
  if (!sameUser && !sameGuest) {
    throw new ForbiddenException('Bạn không có quyền thao tác trên lượt làm bài này');
  }
}

export const attemptsService = {
  async startAttempt({ examSetId, mode, user, guestToken }) {
    const owner = await resolveOwner({ user, guestToken });
    const examSet = await examSetsRepository.findByIdWithQuestions(examSetId);
    if (!examSet) {
      throw new NotFoundException('Không tìm thấy bộ đề trắc nghiệm');
    }
    if (!examSet.is_public && examSet.author_id !== owner.userId) {
      throw new ForbiddenException('Bạn không có quyền làm bộ đề riêng tư này');
    }
    if (examSet.questions.length === 0) {
      throw new BadRequestException('Bộ đề chưa có câu hỏi nào');
    }

    const attempt = await withTransaction((client) =>
      attemptsRepository.createAttempt(client, {
        examSetId: examSet.id,
        userId: owner.userId,
        guestSessionId: owner.guestSessionId,
        mode,
        durationLimitMinutes: mode === 'exam' ? examSet.default_duration_minutes : null,
        totalQuestions: examSet.questions.length,
      })
    );

    return {
      attempt,
      questions: examSet.questions,
    };
  },

  async answerQuestion({ attemptId, questionId, selectedKey, user, guestToken }) {
    const owner = await resolveOwner({ user, guestToken });
    const attempt = await attemptsRepository.findAttemptById(attemptId);
    if (!attempt) {
      throw new NotFoundException('Không tìm thấy lượt làm bài');
    }
    assertAttemptOwnership(attempt, owner);

    if (attempt.status === 'submitted') {
      throw new BadRequestException('Bài làm đã được nộp, không thể thay đổi đáp án');
    }

    const question = await attemptsRepository.findQuestionWithOptions(questionId);
    if (!question || question.exam_set_id !== attempt.exam_set_id) {
      throw new NotFoundException('Câu hỏi không thuộc bộ đề của lượt làm bài này');
    }

    const normalizedKey = selectedKey.toUpperCase();
    const chosenOption = question.options.find((opt) => opt.key === normalizedKey);
    if (!chosenOption) {
      throw new BadRequestException(`Lựa chọn ${normalizedKey} không tồn tại trong câu hỏi này`);
    }

    const isCorrect = Boolean(chosenOption.is_correct);
    const questionSnapshot = {
      content: question.content,
      explanation: question.explanation,
      options: question.options,
    };

    const savedAnswer = await withTransaction(async (client) => {
      const answer = await attemptsRepository.upsertAttemptAnswer(client, {
        attemptId,
        questionId,
        selectedOptionId: chosenOption.id,
        selectedKey: normalizedKey,
        isCorrect,
        questionSnapshot,
      });

      if (!isCorrect && owner.userId) {
        await attemptsRepository.recordWrongQuestionStat(client, {
          userId: owner.userId,
          questionId,
        });
      }

      return answer;
    });

    // Ở chế độ Fast Study (practice), trả về kết quả chấm tức thì để hiển thị tích xanh / sai đỏ & cho chọn lại
    if (attempt.mode === 'practice') {
      return {
        answerId: savedAnswer.id,
        questionId,
        selectedKey: normalizedKey,
        isCorrect,
        canRetry: !isCorrect,
        attemptCount: savedAnswer.attempt_count,
        firstAttemptCorrect: savedAnswer.first_attempt_correct,
      };
    }

    // Ở chế độ thi thử (exam), không tiết lộ đúng/sai trước khi nộp bài
    return {
      answerId: savedAnswer.id,
      questionId,
      selectedKey: normalizedKey,
      saved: true,
    };
  },

  async submitAttempt({ attemptId, user, guestToken }) {
    const owner = await resolveOwner({ user, guestToken });
    const attempt = await attemptsRepository.findAttemptById(attemptId);
    if (!attempt) {
      throw new NotFoundException('Không tìm thấy lượt làm bài');
    }
    assertAttemptOwnership(attempt, owner);

    if (attempt.status === 'submitted') {
      return {
        attempt,
        answers: await attemptsRepository.findAttemptAnswers(attemptId),
      };
    }

    const submitted = await attemptsRepository.submitAttempt(attemptId);
    const answers = await attemptsRepository.findAttemptAnswers(attemptId);
    return {
      attempt: submitted,
      answers,
    };
  },

  async getAttemptDetail({ attemptId, user, guestToken }) {
    const owner = await resolveOwner({ user, guestToken });
    const attempt = await attemptsRepository.findAttemptById(attemptId);
    if (!attempt) {
      throw new NotFoundException('Không tìm thấy lượt làm bài');
    }
    assertAttemptOwnership(attempt, owner);

    const answers = await attemptsRepository.findAttemptAnswers(attemptId);
    return { attempt, answers };
  },

  async getMyExamHistory(userId) {
    return attemptsRepository.getUserExamHistory(userId);
  },

  async getMyWrongQuestions(userId, limit) {
    return attemptsRepository.getUserTopWrongQuestions(userId, limit);
  },
};
