import { query } from '../../config/db.js';

export const flashcardsRepository = {
  async countByCategoryAndLevel(category, level, client = null) {
    const exec = client ? client.query.bind(client) : query;
    const { rows } = await exec(
      `SELECT COUNT(*)::int AS total
       FROM flashcards
       WHERE category = $1 AND level = $2`,
      [category, level]
    );
    return rows[0]?.total || 0;
  },

  async getBatch(category, level, offset = 0, limit = 20, client = null) {
    const exec = client ? client.query.bind(client) : query;
    const { rows } = await exec(
      `SELECT id, category, level, order_index, front_main, back_main, metadata
       FROM flashcards
       WHERE category = $1 AND level = $2
       ORDER BY order_index ASC
       OFFSET $3 LIMIT $4`,
      [category, level, offset, limit]
    );
    return rows;
  },

  async findById(id, client = null) {
    const exec = client ? client.query.bind(client) : query;
    const { rows } = await exec(
      `SELECT id, category, level, order_index, front_main, back_main, metadata
       FROM flashcards
       WHERE id = $1`,
      [id]
    );
    return rows[0] || null;
  },

  async getProgress(userId, category, level, client = null, forUpdate = false) {
    const exec = client ? client.query.bind(client) : query;
    const lockClause = forUpdate ? 'FOR UPDATE' : '';
    const { rows } = await exec(
      `SELECT id, user_id, category, level, cycle_number, current_offset, current_batch_completed_ids, updated_at
       FROM user_flashcard_progress
       WHERE user_id = $1 AND category = $2 AND level = $3
       ${lockClause}`,
      [userId, category, level]
    );
    return rows[0] || null;
  },

  async upsertProgress(
    { userId, category, level, cycleNumber, currentOffset, completedIds },
    client = null
  ) {
    const exec = client ? client.query.bind(client) : query;
    const { rows } = await exec(
      `INSERT INTO user_flashcard_progress (
         user_id, category, level, cycle_number, current_offset, current_batch_completed_ids, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, NOW())
       ON CONFLICT (user_id, category, level)
       DO UPDATE SET
         cycle_number = EXCLUDED.cycle_number,
         current_offset = EXCLUDED.current_offset,
         current_batch_completed_ids = EXCLUDED.current_batch_completed_ids,
         updated_at = NOW()
       RETURNING *`,
      [userId, category, level, cycleNumber, currentOffset, JSON.stringify(completedIds)]
    );
    return rows[0];
  },

  async addUnremembered({ userId, flashcardId, category, level }, client = null) {
    const exec = client ? client.query.bind(client) : query;
    await exec(
      `INSERT INTO user_unremembered_flashcards (user_id, flashcard_id, category, level)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, flashcard_id) DO NOTHING`,
      [userId, flashcardId, category, level]
    );
  },

  async removeUnremembered(userId, flashcardId, client = null) {
    const exec = client ? client.query.bind(client) : query;
    await exec(
      `DELETE FROM user_unremembered_flashcards
       WHERE user_id = $1 AND flashcard_id = $2`,
      [userId, flashcardId]
    );
  },

  async getReviewSummary(userId) {
    const { rows } = await query(
      `SELECT category, COUNT(*)::int AS count
       FROM user_unremembered_flashcards
       WHERE user_id = $1
       GROUP BY category`,
      [userId]
    );

    const summary = { kanji: 0, vocab: 0, grammar: 0 };
    for (const row of rows) {
      if (row.category in summary) {
        summary[row.category] = row.count;
      }
    }
    return summary;
  },

  async getReviewCards(userId, category) {
    const { rows } = await query(
      `SELECT f.id, f.category, f.level, f.order_index, f.front_main, f.back_main, f.metadata,
              u.created_at AS marked_at
       FROM user_unremembered_flashcards u
       INNER JOIN flashcards f ON f.id = u.flashcard_id
       WHERE u.user_id = $1 AND u.category = $2
       ORDER BY u.created_at ASC`,
      [userId, category]
    );
    return rows;
  },
};
