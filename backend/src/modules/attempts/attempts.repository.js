import { query } from '../../config/db.js';

export const attemptsRepository = {
  async createAttempt(client, { examSetId, userId, guestSessionId, mode, durationLimitMinutes, totalQuestions }) {
    const { rows } = await client.query(
      `INSERT INTO quiz_attempts (
          exam_set_id, user_id, guest_session_id, mode, duration_limit_minutes, total_questions
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [examSetId, userId || null, guestSessionId || null, mode, durationLimitMinutes || null, totalQuestions]
    );

    await client.query(`UPDATE exam_sets SET attempt_count = attempt_count + 1 WHERE id = $1`, [examSetId]);
    return rows[0];
  },

  async findAttemptById(attemptId) {
    const { rows } = await query(`SELECT * FROM quiz_attempts WHERE id = $1`, [attemptId]);
    return rows[0] || null;
  },

  async findQuestionWithOptions(questionId) {
    const { rows } = await query(
      `SELECT
          q.id,
          q.exam_set_id,
          q.content,
          q.explanation,
          JSONB_AGG(
            JSONB_BUILD_OBJECT(
              'id', qo.id,
              'key', qo.option_key,
              'content', qo.content,
              'is_correct', qo.is_correct,
              'order_index', qo.order_index
            ) ORDER BY qo.order_index
          ) AS options
       FROM questions q
       JOIN question_options qo ON qo.question_id = q.id
       WHERE q.id = $1 AND q.is_active = TRUE
       GROUP BY q.id`,
      [questionId]
    );
    return rows[0] || null;
  },

  async upsertAttemptAnswer(
    client,
    { attemptId, questionId, selectedOptionId, selectedKey, isCorrect, questionSnapshot }
  ) {
    const { rows } = await client.query(
      `INSERT INTO attempt_answers (
          attempt_id, question_id, selected_option_id, selected_key,
          is_correct, first_attempt_correct, attempt_count, question_snapshot
       )
       VALUES ($1, $2, $3, $4, $5, $5, 1, $6)
       ON CONFLICT (attempt_id, question_id)
       DO UPDATE SET
          selected_option_id = EXCLUDED.selected_option_id,
          selected_key = EXCLUDED.selected_key,
          is_correct = EXCLUDED.is_correct,
          attempt_count = attempt_answers.attempt_count + 1,
          question_snapshot = EXCLUDED.question_snapshot,
          updated_at = NOW()
       RETURNING *`,
      [attemptId, questionId, selectedOptionId, selectedKey, isCorrect, JSON.stringify(questionSnapshot)]
    );
    return rows[0];
  },

  async recordWrongQuestionStat(client, { userId, questionId }) {
    await client.query(
      `INSERT INTO user_wrong_question_stats (user_id, question_id, wrong_count, last_wrong_at, last_practiced_at)
       VALUES ($1, $2, 1, NOW(), NOW())
       ON CONFLICT (user_id, question_id)
       DO UPDATE SET
          wrong_count = user_wrong_question_stats.wrong_count + 1,
          last_wrong_at = NOW(),
          last_practiced_at = NOW()`,
      [userId, questionId]
    );
  },

  async submitAttempt(attemptId) {
    const { rows } = await query(
      `WITH summary AS (
          SELECT
              qa.id AS attempt_id,
              qa.total_questions,
              COUNT(aa.id) FILTER (WHERE aa.is_correct = TRUE)::INT AS correct_count,
              COUNT(aa.id) FILTER (WHERE aa.first_attempt_correct = TRUE)::INT AS first_try_correct_count
          FROM quiz_attempts qa
          LEFT JOIN attempt_answers aa ON aa.attempt_id = qa.id
          WHERE qa.id = $1
          GROUP BY qa.id, qa.total_questions
      )
      UPDATE quiz_attempts qa
      SET
          correct_count = s.correct_count,
          first_try_correct_count = s.first_try_correct_count,
          score_10 = CASE
              WHEN s.total_questions > 0
                  THEN ROUND((s.correct_count::NUMERIC / s.total_questions) * 10, 2)
              ELSE 0.00
          END,
          status = 'submitted',
          submitted_at = NOW()
      FROM summary s
      WHERE qa.id = s.attempt_id
      RETURNING *`,
      [attemptId]
    );
    return rows[0] || null;
  },

  async findAttemptAnswers(attemptId) {
    const { rows } = await query(
      `SELECT id, question_id, selected_option_id, selected_key, is_correct,
              first_attempt_correct, attempt_count, question_snapshot, answered_at, updated_at
       FROM attempt_answers
       WHERE attempt_id = $1
       ORDER BY answered_at ASC`,
      [attemptId]
    );
    return rows;
  },

  async getUserExamHistory(userId) {
    const { rows } = await query(
      `SELECT
          es.id AS exam_set_id,
          es.title AS exam_title,
          COUNT(qa.id)::INT AS total_exam_attempts,
          MAX(qa.score_10) AS highest_score_10,
          ROUND(AVG(qa.score_10), 2) AS average_score_10,
          MAX(qa.submitted_at) AS last_attempt_at,
          JSONB_AGG(
            JSONB_BUILD_OBJECT(
              'attempt_id', qa.id,
              'score_10', qa.score_10,
              'correct_count', qa.correct_count,
              'total_questions', qa.total_questions,
              'submitted_at', qa.submitted_at
            ) ORDER BY qa.submitted_at DESC
          ) AS attempt_history
       FROM quiz_attempts qa
       JOIN exam_sets es ON es.id = qa.exam_set_id
       WHERE qa.user_id = $1
         AND qa.mode = 'exam'
         AND qa.status = 'submitted'
       GROUP BY es.id, es.title
       ORDER BY last_attempt_at DESC`,
      [userId]
    );
    return rows;
  },

  async getUserTopWrongQuestions(userId, limit = 20) {
    const { rows } = await query(
      `SELECT
          q.id AS question_id,
          es.id AS exam_set_id,
          es.title AS exam_title,
          q.content AS question_content,
          q.explanation,
          uws.wrong_count,
          uws.last_wrong_at,
          JSONB_AGG(
            JSONB_BUILD_OBJECT(
              'option_id', qo.id,
              'key', qo.option_key,
              'content', qo.content,
              'is_correct', qo.is_correct
            ) ORDER BY qo.order_index
          ) AS options
       FROM user_wrong_question_stats uws
       JOIN questions q ON q.id = uws.question_id
       JOIN exam_sets es ON es.id = q.exam_set_id
       JOIN question_options qo ON qo.question_id = q.id
       WHERE uws.user_id = $1 AND q.is_active = TRUE
       GROUP BY q.id, es.id, es.title, q.content, q.explanation, uws.wrong_count, uws.last_wrong_at
       ORDER BY uws.wrong_count DESC, uws.last_wrong_at DESC
       LIMIT $2`,
      [userId, limit]
    );
    return rows;
  },
};
