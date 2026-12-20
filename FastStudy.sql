-- =========================================================
-- Fast Study — Ôn Thi & Thi Thử Trắc Nghiệm
-- Target DBMS: PostgreSQL 15+
-- =========================================================

-- =========================================================
-- ENUM TYPES
-- =========================================================
CREATE TYPE user_role AS ENUM ('student', 'author', 'admin');
CREATE TYPE import_source_type AS ENUM ('word_docx', 'raw_text');
CREATE TYPE parse_status_type AS ENUM ('pending', 'success', 'failed');
CREATE TYPE attempt_mode AS ENUM ('practice', 'exam');
CREATE TYPE attempt_status AS ENUM ('in_progress', 'submitted');

-- =========================================================
-- 1. USERS & GUEST SESSIONS
-- =========================================================
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           TEXT NOT NULL UNIQUE,
    password_hash   TEXT,
    full_name       TEXT NOT NULL,
    role            user_role NOT NULL DEFAULT 'student',
    auth_provider   TEXT NOT NULL DEFAULT 'local' CHECK (auth_provider IN ('local', 'google')),
    google_id       TEXT UNIQUE,
    avatar_url      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE guest_sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_token   TEXT NOT NULL UNIQUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =========================================================
-- 2. EXAM SETS & IMPORT SOURCES
-- =========================================================
CREATE TABLE exam_sets (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id                UUID REFERENCES users(id) ON DELETE SET NULL,
    title                    TEXT NOT NULL,
    description              TEXT,
    tags                     TEXT[] NOT NULL DEFAULT '{}',
    default_duration_minutes INT NOT NULL DEFAULT 45 CHECK (default_duration_minutes > 0),
    is_public                BOOLEAN NOT NULL DEFAULT FALSE,
    shuffle_questions        BOOLEAN NOT NULL DEFAULT FALSE,
    shuffle_options          BOOLEAN NOT NULL DEFAULT FALSE,
    attempt_count            INT NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE import_sources (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_set_id         UUID NOT NULL REFERENCES exam_sets(id) ON DELETE CASCADE,
    uploaded_by         UUID REFERENCES users(id) ON DELETE SET NULL,
    source_type         import_source_type NOT NULL,
    file_name           TEXT,
    file_url            TEXT,
    file_checksum       TEXT,
    raw_questions_text  TEXT,
    raw_answers_text    TEXT,
    parse_status        parse_status_type NOT NULL DEFAULT 'pending',
    parse_error         TEXT,
    parsed_count        INT NOT NULL DEFAULT 0 CHECK (parsed_count >= 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_import_payload CHECK (
        (source_type = 'word_docx' AND file_name IS NOT NULL)
        OR (source_type = 'raw_text' AND raw_questions_text IS NOT NULL)
    )
);

-- =========================================================
-- 3. QUESTIONS & OPTIONS
-- =========================================================
CREATE TABLE questions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_set_id     UUID NOT NULL REFERENCES exam_sets(id) ON DELETE CASCADE,
    order_index     INT NOT NULL CHECK (order_index > 0),
    content         TEXT NOT NULL,
    explanation     TEXT,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_question_order_per_exam UNIQUE (exam_set_id, order_index)
);

CREATE TABLE question_options (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id     UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    option_key      TEXT NOT NULL CHECK (option_key ~ '^[A-Z]$'),
    content         TEXT NOT NULL,
    is_correct      BOOLEAN NOT NULL DEFAULT FALSE,
    order_index     INT NOT NULL CHECK (order_index > 0),
    CONSTRAINT uq_option_key_per_question UNIQUE (question_id, option_key)
);

-- Đảm bảo mỗi câu hỏi chỉ có tối đa 1 đáp án đúng (Single-choice A/B/C/D)
CREATE UNIQUE INDEX uq_one_correct_option_per_question
    ON question_options (question_id)
    WHERE is_correct = TRUE;

-- =========================================================
-- 4. QUIZ ATTEMPTS & ANSWERS (PRACTICE + MOCK EXAM)
-- =========================================================
CREATE TABLE quiz_attempts (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_set_id             UUID REFERENCES exam_sets(id) ON DELETE SET NULL,
    user_id                 UUID REFERENCES users(id) ON DELETE CASCADE,
    guest_session_id        UUID REFERENCES guest_sessions(id) ON DELETE CASCADE,
    mode                    attempt_mode NOT NULL,
    status                  attempt_status NOT NULL DEFAULT 'in_progress',
    duration_limit_minutes  INT CHECK (duration_limit_minutes IS NULL OR duration_limit_minutes > 0),
    total_questions         INT NOT NULL DEFAULT 0 CHECK (total_questions >= 0),
    correct_count           INT NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
    first_try_correct_count INT NOT NULL DEFAULT 0 CHECK (first_try_correct_count >= 0),
    score_10                NUMERIC(4, 2) NOT NULL DEFAULT 0.00 CHECK (score_10 >= 0 AND score_10 <= 10),
    started_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    submitted_at            TIMESTAMPTZ,
    CONSTRAINT chk_attempt_owner CHECK (
        user_id IS NOT NULL OR guest_session_id IS NOT NULL
    )
);

CREATE TABLE attempt_answers (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id              UUID NOT NULL REFERENCES quiz_attempts(id) ON DELETE CASCADE,
    question_id             UUID REFERENCES questions(id) ON DELETE SET NULL,
    selected_option_id      UUID REFERENCES question_options(id) ON DELETE SET NULL,
    selected_key            TEXT NOT NULL CHECK (selected_key ~ '^[A-Z]$'),
    is_correct              BOOLEAN NOT NULL,
    first_attempt_correct   BOOLEAN NOT NULL,
    attempt_count           INT NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
    question_snapshot       JSONB NOT NULL,
    answered_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_answer_per_attempt_question UNIQUE (attempt_id, question_id)
);

-- =========================================================
-- 5. FAST STUDY: WRONG QUESTION STATS
-- =========================================================
CREATE TABLE user_wrong_question_stats (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id       UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    wrong_count       INT NOT NULL DEFAULT 1 CHECK (wrong_count >= 1),
    last_wrong_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_practiced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_wrong_question UNIQUE (user_id, question_id)
);

-- =========================================================
-- INDEXES
-- =========================================================
CREATE INDEX idx_exam_sets_author_id ON exam_sets (author_id);
CREATE INDEX idx_exam_sets_public_created ON exam_sets (is_public, created_at DESC);
CREATE INDEX idx_import_sources_exam_set_id ON import_sources (exam_set_id);
CREATE INDEX idx_questions_exam_set_active ON questions (exam_set_id, is_active, order_index);
CREATE INDEX idx_question_options_question_id ON question_options (question_id, order_index);

CREATE INDEX idx_quiz_attempts_user_history
    ON quiz_attempts (user_id, mode, submitted_at DESC)
    WHERE user_id IS NOT NULL;
CREATE INDEX idx_quiz_attempts_guest_history
    ON quiz_attempts (guest_session_id, started_at DESC)
    WHERE guest_session_id IS NOT NULL;
CREATE INDEX idx_quiz_attempts_exam_set_id ON quiz_attempts (exam_set_id);

CREATE INDEX idx_attempt_answers_attempt_id ON attempt_answers (attempt_id);
CREATE INDEX idx_wrong_stats_user_top
    ON user_wrong_question_stats (user_id, wrong_count DESC, last_wrong_at DESC);

CREATE INDEX idx_exam_sets_tags_gin ON exam_sets USING GIN (tags);
CREATE INDEX idx_attempt_answers_snapshot_gin ON attempt_answers USING GIN (question_snapshot);


-- =========================================================
-- 6. FLASHCARDS - HỌC TIẾNG NHẬT
-- =========================================================
CREATE TABLE IF NOT EXISTS flashcards (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category    VARCHAR(20) NOT NULL CHECK (category IN ('kanji', 'vocab', 'grammar')),
    level       VARCHAR(20) NOT NULL CHECK (level IN ('basic', 'n5', 'n4', 'n3', 'n2', 'n1')),
    order_index INT NOT NULL DEFAULT 0,
    front_main  TEXT NOT NULL,
    back_main   TEXT NOT NULL,
    metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (category, level, order_index)
);

CREATE INDEX IF NOT EXISTS idx_flashcards_cat_lvl_order
    ON flashcards (category, level, order_index);

CREATE TABLE IF NOT EXISTS user_flashcard_progress (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category                    VARCHAR(20) NOT NULL CHECK (category IN ('kanji', 'vocab', 'grammar')),
    level                       VARCHAR(20) NOT NULL CHECK (level IN ('basic', 'n5', 'n4', 'n3', 'n2', 'n1')),
    cycle_number                INT NOT NULL DEFAULT 1,
    current_offset              INT NOT NULL DEFAULT 0,
    current_batch_completed_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, category, level)
);

CREATE INDEX IF NOT EXISTS idx_user_flashcard_progress_user
    ON user_flashcard_progress (user_id, category, level);

CREATE TABLE IF NOT EXISTS user_unremembered_flashcards (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    flashcard_id UUID NOT NULL REFERENCES flashcards(id) ON DELETE CASCADE,
    category     VARCHAR(20) NOT NULL CHECK (category IN ('kanji', 'vocab', 'grammar')),
    level        VARCHAR(20) NOT NULL CHECK (level IN ('basic', 'n5', 'n4', 'n3', 'n2', 'n1')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, flashcard_id)
);

CREATE INDEX IF NOT EXISTS idx_user_unremembered_user_cat
    ON user_unremembered_flashcards (user_id, category);
