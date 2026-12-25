ALTER TABLE jobs
    ADD COLUMN published_at TIMESTAMP NULL AFTER expires_at,
    ADD COLUMN moderation_action VARCHAR(20) NULL AFTER rejection_reason,
    ADD COLUMN moderated_at TIMESTAMP NULL AFTER moderation_action,
    ADD COLUMN moderated_by BIGINT UNSIGNED NULL AFTER moderated_at,
    ADD COLUMN lock_version BIGINT NOT NULL DEFAULT 0 AFTER version;

CREATE TABLE job_audit_logs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    job_id BIGINT UNSIGNED NOT NULL,
    actor_user_id BIGINT UNSIGNED NOT NULL,
    actor_role VARCHAR(20) NOT NULL,
    action VARCHAR(32) NOT NULL,
    from_status VARCHAR(24) NULL,
    to_status VARCHAR(24) NULL,
    reason VARCHAR(1000) NULL,
    metadata_json JSON NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_job_audit_logs_job_created (job_id, created_at),
    CONSTRAINT fk_job_audit_logs_job FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
