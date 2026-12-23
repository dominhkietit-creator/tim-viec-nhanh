ALTER TABLE companies
    MODIFY COLUMN verification_status ENUM(
        'UNVERIFIED',
        'PENDING',
        'VERIFIED',
        'REJECTED',
        'NEEDS_ADDITIONAL_DOCUMENTS'
    ) NOT NULL DEFAULT 'UNVERIFIED';

CREATE TABLE company_verification_history (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    company_id BIGINT UNSIGNED NOT NULL,
    from_status ENUM('UNVERIFIED','PENDING','VERIFIED','REJECTED','NEEDS_ADDITIONAL_DOCUMENTS') NULL,
    to_status ENUM('UNVERIFIED','PENDING','VERIFIED','REJECTED','NEEDS_ADDITIONAL_DOCUMENTS') NOT NULL,
    action ENUM('SUBMITTED','APPROVED','REJECTED','ADDITIONAL_DOCUMENTS_REQUESTED','RESUBMITTED','REVOKED') NOT NULL,
    actor_user_id BIGINT UNSIGNED NULL,
    actor_role VARCHAR(20) NOT NULL,
    reason VARCHAR(1000) NULL,
    note VARCHAR(2000) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_company_verification_history_company_created (company_id, created_at),
    CONSTRAINT fk_company_verification_history_company
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
