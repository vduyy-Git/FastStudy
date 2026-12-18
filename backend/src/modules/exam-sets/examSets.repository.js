import { query } from '../../config/db.js';

export const examSetsRepository = {
  async list({ page, limit, search, tag, userId }) {
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (userId) {
      params.push(userId);
      conditions.push(`(es.is_public = TRUE OR es.author_id = $${params.length})`);
    } else {
      conditions.push(`es.is_public = TRUE`);
    }

    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(es.title ILIKE $${params.length} OR COALESCE(es.description, '') ILIKE $${params.length})`);
    }

    if (tag) {
      params.push(tag);
      conditions.push(`$${params.length} = ANY(es.tags)`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await query(
      `SELECT COUNT(*)::INT AS total FROM exam_sets es ${whereClause}`,
      params
    );

    const listParams = [...params, limit, offset];
    const { rows } = await query(
      `SELECT
          es.id,
          es.author_id,
          es.title,
          es.description,
          es.tags,
          es.default_duration_minutes,
          es.is_public,
          es.shuffle_questions,
          es.shuffle_options,
          es.attempt_count,
          es.created_at,
          (SELECT COUNT(*)::INT FROM questions q WHERE q.exam_set_id = es.id AND q.is_active = TRUE) AS question_count
       FROM exam_sets es
       ${whereClause}
       ORDER BY es.created_at DESC
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    return { items: rows, total: countResult.rows[0].total };
  },

  async findByIdWithQuestions(examSetId) {
    const { rows: examRows } = await query(
      `SELECT id, author_id, title, description, tags, default_duration_minutes,
              is_public, shuffle_questions, shuffle_options, attempt_count, created_at, updated_at
       FROM exam_sets
       WHERE id = $1`,
      [examSetId]
    );
    const examSet = examRows[0];
    if (!examSet) return null;

    const { rows: questionRows } = await query(
      `SELECT
          q.id,
          q.order_index,
          q.content,
          q.explanation,
          COALESCE(
            JSONB_AGG(
              JSONB_BUILD_OBJECT(
                'id', qo.id,
                'key', qo.option_key,
                'content', qo.content,
                'is_correct', qo.is_correct,
                'order_index', qo.order_index
              ) ORDER BY qo.order_index
            ) FILTER (WHERE qo.id IS NOT NULL),
            '[]'::JSONB
          ) AS options
       FROM questions q
       LEFT JOIN question_options qo ON qo.question_id = q.id
       WHERE q.exam_set_id = $1 AND q.is_active = TRUE
       GROUP BY q.id
       ORDER BY q.order_index ASC`,
      [examSetId]
    );

    return {
      ...examSet,
      questions: questionRows,
    };
  },

  async createExamSetWithQuestions(client, payload) {
    const {
      authorId,
      title,
      description,
      tags,
      defaultDurationMinutes,
      isPublic,
      shuffleQuestions,
      shuffleOptions,
      importSource,
      parsedQuestions,
    } = payload;

    const { rows: examRows } = await client.query(
      `INSERT INTO exam_sets (
          author_id, title, description, tags, default_duration_minutes,
          is_public, shuffle_questions, shuffle_options
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        authorId || null,
        title,
        description || null,
        tags || [],
        defaultDurationMinutes,
        isPublic,
        shuffleQuestions,
        shuffleOptions,
      ]
    );
    const examSet = examRows[0];

    await client.query(
      `INSERT INTO import_sources (
          exam_set_id, uploaded_by, source_type, file_name, file_url,
          file_checksum, raw_questions_text, raw_answers_text, parse_status, parsed_count
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'success', $9)`,
      [
        examSet.id,
        authorId || null,
        importSource.sourceType,
        importSource.fileName || null,
        importSource.fileUrl || null,
        importSource.fileChecksum || null,
        importSource.rawQuestionsText || null,
        importSource.rawAnswersText || null,
        parsedQuestions.length,
      ]
    );

    for (const q of parsedQuestions) {
      const { rows: qRows } = await client.query(
        `INSERT INTO questions (exam_set_id, order_index, content, explanation)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [examSet.id, q.orderIndex, q.content, q.explanation || null]
      );
      const questionId = qRows[0].id;

      for (const opt of q.options) {
        await client.query(
          `INSERT INTO question_options (question_id, option_key, content, is_correct, order_index)
           VALUES ($1, $2, $3, $4, $5)`,
          [questionId, opt.key, opt.content, Boolean(opt.isCorrect), opt.orderIndex]
        );
      }
    }

    return examSet;
  },

  async findOwnerById(examSetId) {
    const { rows } = await query(`SELECT id, author_id, is_public FROM exam_sets WHERE id = $1`, [examSetId]);
    return rows[0] || null;
  },

  async deleteById(examSetId) {
    const { rowCount } = await query(`DELETE FROM exam_sets WHERE id = $1`, [examSetId]);
    return rowCount > 0;
  },
};
