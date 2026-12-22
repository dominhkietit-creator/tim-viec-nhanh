CREATE TABLE ai_accounts (
    user_id BIGINT NOT NULL PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE cv_analyses (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    cv_id BIGINT NOT NULL,
    cv_version INT NOT NULL,
    engine VARCHAR(160) NOT NULL,
    result_json LONGTEXT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_analysis_snapshot UNIQUE(user_id,cv_id,cv_version,engine),
    INDEX idx_analysis_user(user_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE cv_job_matches (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    cv_id BIGINT NOT NULL,
    cv_version INT NOT NULL,
    job_id BIGINT NOT NULL,
    job_version INT NOT NULL,
    algorithm VARCHAR(40) NOT NULL,
    result_json LONGTEXT NOT NULL,
    helpful BOOLEAN NULL,
    feedback_note VARCHAR(500) NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT uk_match_snapshot UNIQUE(user_id,cv_id,cv_version,job_id,job_version,algorithm),
    INDEX idx_match_user(user_id,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE interview_sessions (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    cv_id BIGINT NOT NULL,
    cv_version INT NOT NULL,
    job_id BIGINT NOT NULL,
    job_version INT NOT NULL,
    target_role VARCHAR(255) NOT NULL,
    interview_type VARCHAR(20) NOT NULL,
    difficulty VARCHAR(20) NOT NULL,
    status VARCHAR(20) NOT NULL,
    engine VARCHAR(160) NOT NULL,
    question_bank_json LONGTEXT NOT NULL,
    overall_score DOUBLE NULL,
    summary_feedback VARCHAR(1000) NULL,
    deleted BOOLEAN NOT NULL DEFAULT FALSE,
    started_at DATETIME(6) NOT NULL,
    completed_at DATETIME(6) NULL,
    INDEX idx_interview_quota(user_id,started_at),
    INDEX idx_interview_status(user_id,status,deleted)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE interview_messages (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    session_id BIGINT NOT NULL,
    turn_order INT NOT NULL,
    category VARCHAR(30) NOT NULL,
    question VARCHAR(2000) NOT NULL,
    answer LONGTEXT NULL,
    score DOUBLE NULL,
    feedback_json LONGTEXT NULL,
    CONSTRAINT uk_interview_turn UNIQUE(session_id,turn_order),
    CONSTRAINT fk_message_session FOREIGN KEY(session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE ai_requests (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    request_key VARCHAR(80) NOT NULL,
    operation VARCHAR(30) NOT NULL,
    fingerprint VARCHAR(64) NOT NULL,
    resource_id BIGINT NOT NULL,
    CONSTRAINT uk_ai_request UNIQUE(user_id,request_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE ai_usage_logs (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    feature_type VARCHAR(40) NOT NULL,
    model_name VARCHAR(160) NOT NULL,
    prompt_tokens INT NOT NULL,
    completion_tokens INT NOT NULL,
    estimated_cost_usd DECIMAL(20,8) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL,
    error_code VARCHAR(60) NULL,
    created_at DATETIME(6) NOT NULL,
    INDEX idx_ai_usage_user(user_id,created_at),
    INDEX idx_ai_usage_created(created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
