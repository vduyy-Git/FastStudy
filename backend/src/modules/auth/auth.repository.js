import { query } from '../../config/db.js';

export const authRepository = {
  async findByEmail(email) {
    const { rows } = await query(
      `SELECT id, email, password_hash, full_name, role, auth_provider, google_id, avatar_url, created_at
       FROM users
       WHERE email = $1`,
      [email]
    );
    return rows[0] || null;
  },

  async findById(id) {
    const { rows } = await query(
      `SELECT id, email, full_name, role, auth_provider, avatar_url, created_at
       FROM users
       WHERE id = $1`,
      [id]
    );
    return rows[0] || null;
  },

  async findByGoogleId(googleId) {
    const { rows } = await query(
      `SELECT id, email, full_name, role, auth_provider, google_id, avatar_url, created_at
       FROM users
       WHERE google_id = $1`,
      [googleId]
    );
    return rows[0] || null;
  },

  async createUser({ email, passwordHash, fullName, role = 'student' }) {
    const { rows } = await query(
      `INSERT INTO users (email, password_hash, full_name, role, auth_provider)
       VALUES ($1, $2, $3, $4, 'local')
       RETURNING id, email, full_name, role, auth_provider, avatar_url, created_at`,
      [email, passwordHash, fullName, role]
    );
    return rows[0];
  },

  async createGoogleUser({ email, fullName, googleId, avatarUrl }) {
    const { rows } = await query(
      `INSERT INTO users (email, full_name, role, auth_provider, google_id, avatar_url)
       VALUES ($1, $2, 'student', 'google', $3, $4)
       RETURNING id, email, full_name, role, auth_provider, avatar_url, created_at`,
      [email, fullName, googleId, avatarUrl || null]
    );
    return rows[0];
  },

  async linkGoogleAccount(userId, { googleId, avatarUrl }) {
    const { rows } = await query(
      `UPDATE users
       SET google_id = COALESCE(google_id, $2),
           avatar_url = COALESCE(avatar_url, $3),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, email, full_name, role, auth_provider, avatar_url, created_at`,
      [userId, googleId, avatarUrl || null]
    );
    return rows[0];
  },

  async createGuestSession(sessionToken) {
    const { rows } = await query(
      `INSERT INTO guest_sessions (session_token)
       VALUES ($1)
       RETURNING id, session_token, created_at`,
      [sessionToken]
    );
    return rows[0];
  },

  async findGuestByToken(sessionToken) {
    const { rows } = await query(
      `SELECT id, session_token, created_at, last_active_at
       FROM guest_sessions
       WHERE session_token = $1`,
      [sessionToken]
    );
    return rows[0] || null;
  },
};
