SET @add_recruitment_stage = IF(
    (SELECT COUNT(*) FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND table_name = 'applications'
          AND column_name = 'recruitment_stage') = 0,
    'ALTER TABLE applications ADD COLUMN recruitment_stage ENUM(''APPLIED'',''SCREENING'',''SHORTLISTED'',''INTERVIEWING'',''OFFERED'',''OFFER_ACCEPTED'',''OFFER_DECLINED'',''OFFER_EXPIRED'',''HIRED'',''REJECTED'',''WITHDRAWN'') NOT NULL DEFAULT ''APPLIED'' AFTER status',
    'SELECT 1'
);
PREPARE add_recruitment_stage_statement FROM @add_recruitment_stage;
EXECUTE add_recruitment_stage_statement;
DEALLOCATE PREPARE add_recruitment_stage_statement;

UPDATE applications
SET recruitment_stage = CASE
    WHEN status = 'PENDING' THEN 'APPLIED'
    WHEN status = 'REVIEWED' AND shortlisted = 1 THEN 'SHORTLISTED'
    WHEN status = 'REVIEWED' THEN 'SCREENING'
    WHEN status = 'INTERVIEWING' THEN 'INTERVIEWING'
    WHEN status = 'OFFERED' THEN 'OFFERED'
    WHEN status = 'REJECTED' THEN 'REJECTED'
    WHEN status = 'WITHDRAWN' THEN 'WITHDRAWN'
END;

CREATE TABLE IF NOT EXISTS application_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    application_id BIGINT UNSIGNED NOT NULL,
    action VARCHAR(60) NOT NULL,
    from_status VARCHAR(32) NULL,
    to_status VARCHAR(32) NULL,
    from_stage VARCHAR(32) NULL,
    to_stage VARCHAR(32) NULL,
    actor_user_id BIGINT UNSIGNED NULL,
    actor_role VARCHAR(20) NULL,
    reason TEXT NULL,
    resource_type VARCHAR(32) NULL,
    resource_id BIGINT UNSIGNED NULL,
    occurred_at TIMESTAMP(6) NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_application_history_application_time (application_id, occurred_at, id),
    CONSTRAINT fk_application_history_application
        FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO application_history (
    application_id,
    action,
    from_status,
    to_status,
    actor_user_id,
    reason,
    occurred_at
)
SELECT
    a.id,
    h.action,
    h.from_status,
    h.to_status,
    h.actor_user_id,
    h.reason,
    CASE
        WHEN h.occurred_at_text REGEXP '^-?[0-9]+([.][0-9]+)?$' THEN
            TIMESTAMPADD(
                MICROSECOND,
                CAST(ROUND(
                    (CAST(h.occurred_at_text AS DECIMAL(20, 9))
                        - FLOOR(CAST(h.occurred_at_text AS DECIMAL(20, 9)))) * 1000000
                ) AS SIGNED),
                TIMESTAMPADD(
                    SECOND,
                    CAST(FLOOR(CAST(h.occurred_at_text AS DECIMAL(20, 9))) AS SIGNED),
                    '1970-01-01 00:00:00'
                )
            )
        ELSE CAST(REPLACE(REPLACE(LEFT(h.occurred_at_text, 26), 'T', ' '), 'Z', '') AS DATETIME(6))
    END
FROM applications a
JOIN JSON_TABLE(
    COALESCE(a.status_history, JSON_ARRAY()),
    '$[*]' COLUMNS (
        action VARCHAR(60) PATH '$.action' NULL ON EMPTY,
        from_status VARCHAR(32) PATH '$.fromStatus' NULL ON EMPTY,
        to_status VARCHAR(32) PATH '$.toStatus' NULL ON EMPTY,
        reason TEXT PATH '$.note' NULL ON EMPTY,
        actor_user_id BIGINT PATH '$.actorUserId' NULL ON EMPTY,
        occurred_at_text VARCHAR(40) PATH '$.occurredAt' NULL ON EMPTY
    )
) h ON h.action IS NOT NULL AND h.occurred_at_text IS NOT NULL
WHERE NOT EXISTS (SELECT 1 FROM application_history);

CREATE TABLE IF NOT EXISTS application_internal_notes (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    application_id BIGINT UNSIGNED NOT NULL,
    author_user_id BIGINT UNSIGNED NOT NULL,
    body TEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    INDEX idx_application_internal_notes_application_time (application_id, created_at, id),
    CONSTRAINT fk_application_internal_notes_application
        FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_evaluations (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    application_id BIGINT UNSIGNED NOT NULL,
    reviewer_user_id BIGINT UNSIGNED NOT NULL,
    rating TINYINT UNSIGNED NOT NULL,
    recommendation ENUM('STRONG_YES', 'YES', 'MIXED', 'NO', 'STRONG_NO') NOT NULL,
    strengths TEXT NULL,
    concerns TEXT NULL,
    notes TEXT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    INDEX idx_application_evaluations_application_time (application_id, created_at, id),
    CONSTRAINT chk_application_evaluations_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT fk_application_evaluations_application
        FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_interviews (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    application_id BIGINT UNSIGNED NOT NULL,
    round_name VARCHAR(80) NOT NULL,
    scheduled_at TIMESTAMP(6) NOT NULL,
    time_zone VARCHAR(64) NOT NULL,
    duration_minutes SMALLINT UNSIGNED NOT NULL,
    meeting_url VARCHAR(1000) NULL,
    location VARCHAR(255) NULL,
    status ENUM('SCHEDULED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'SCHEDULED',
    internal_notes TEXT NULL,
    created_by_user_id BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    INDEX idx_application_interviews_application_time (application_id, scheduled_at),
    INDEX idx_application_interviews_status_time (status, scheduled_at),
    CONSTRAINT chk_application_interviews_duration CHECK (duration_minutes BETWEEN 15 AND 480),
    CONSTRAINT fk_application_interviews_application
        FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_interview_feedback (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    interview_id BIGINT UNSIGNED NOT NULL,
    reviewer_user_id BIGINT UNSIGNED NOT NULL,
    rating TINYINT UNSIGNED NOT NULL,
    recommendation ENUM('STRONG_YES', 'YES', 'MIXED', 'NO', 'STRONG_NO') NOT NULL,
    strengths TEXT NULL,
    concerns TEXT NULL,
    notes TEXT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uk_interview_feedback_reviewer (interview_id, reviewer_user_id),
    CONSTRAINT chk_interview_feedback_rating CHECK (rating BETWEEN 1 AND 5),
    CONSTRAINT fk_interview_feedback_interview
        FOREIGN KEY (interview_id) REFERENCES application_interviews(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS application_offers (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    application_id BIGINT UNSIGNED NOT NULL,
    created_by_user_id BIGINT UNSIGNED NOT NULL,
    salary_amount DECIMAL(15, 2) NULL,
    currency CHAR(3) NOT NULL DEFAULT 'VND',
    employment_type VARCHAR(40) NULL,
    employment_start_date DATE NULL,
    expires_at TIMESTAMP(6) NULL,
    terms TEXT NULL,
    status ENUM('DRAFT', 'SENDING', 'SENT', 'ACCEPTED', 'DECLINED', 'FAILED', 'EXPIRED') NOT NULL DEFAULT 'DRAFT',
    sent_at TIMESTAMP(6) NULL,
    response_at TIMESTAMP(6) NULL,
    response_source ENUM('EMAIL', 'PHONE', 'IN_PERSON', 'OTHER') NULL,
    response_reference VARCHAR(255) NULL,
    response_note TEXT NULL,
    response_recorded_by BIGINT UNSIGNED NULL,
    hire_confirmation_source ENUM('EMAIL', 'PHONE', 'IN_PERSON', 'OTHER') NULL,
    hire_confirmation_reference VARCHAR(255) NULL,
    hire_confirmation_note TEXT NULL,
    hire_confirmed_at TIMESTAMP(6) NULL,
    hire_confirmed_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    INDEX idx_application_offers_application_status (application_id, status),
    CONSTRAINT fk_application_offers_application
        FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
