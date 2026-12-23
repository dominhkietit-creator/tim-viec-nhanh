ALTER TABLE companies
    ADD COLUMN cover_image_url VARCHAR(500) NULL,
    ADD COLUMN culture_description TEXT NULL,
    ADD COLUMN benefits_description TEXT NULL,
    ADD COLUMN representative_name VARCHAR(200) NULL,
    ADD COLUMN representative_title VARCHAR(150) NULL,
    ADD COLUMN recruitment_contact_name VARCHAR(200) NULL,
    ADD COLUMN recruitment_contact_email VARCHAR(254) NULL,
    ADD COLUMN recruitment_contact_phone VARCHAR(30) NULL,
    ADD COLUMN verification_rejection_reason VARCHAR(1000) NULL;

CREATE TABLE company_assets (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    company_id BIGINT UNSIGNED NOT NULL,
    uploaded_by_user_id BIGINT UNSIGNED NOT NULL,
    kind ENUM('LOGO', 'COVER', 'GALLERY', 'VERIFICATION_DOCUMENT') NOT NULL,
    original_file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    file_size BIGINT UNSIGNED NOT NULL,
    sha256 CHAR(64) NOT NULL,
    content LONGBLOB NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_company_assets_owner (company_id, uploaded_by_user_id, kind),
    CONSTRAINT fk_company_assets_company FOREIGN KEY (company_id) REFERENCES companies (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
