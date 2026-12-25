CREATE TABLE application_cv_snapshots (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    application_id BIGINT UNSIGNED NOT NULL,
    cv_id BIGINT UNSIGNED NOT NULL,
    cv_version INT NOT NULL,
    cv_title VARCHAR(200) NOT NULL,
    source_type VARCHAR(20) NOT NULL,
    template_id BIGINT UNSIGNED NULL,
    template_version VARCHAR(40) NOT NULL,
    structured_content LONGTEXT NOT NULL,
    skills_json JSON NOT NULL,
    presentation_json JSON NOT NULL,
    pdf LONGBLOB NULL,
    pdf_sha256 VARCHAR(64) NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_application_cv_snapshot_application UNIQUE(application_id),
    CONSTRAINT fk_application_cv_snapshot_application
        FOREIGN KEY(application_id) REFERENCES applications(id) ON DELETE CASCADE,
    INDEX idx_application_cv_snapshot_cv(cv_id, cv_version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
