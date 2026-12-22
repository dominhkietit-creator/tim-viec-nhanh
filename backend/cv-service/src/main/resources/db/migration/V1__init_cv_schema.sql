CREATE TABLE cv_templates (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE,
    premium BOOLEAN NOT NULL,
    active BOOLEAN NOT NULL,
    layout_config LONGTEXT NOT NULL,
    created_at DATETIME(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE cvs (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    candidate_id BIGINT NOT NULL,
    template_id BIGINT NULL,
    title VARCHAR(200) NOT NULL,
    source_type VARCHAR(20) NOT NULL,
    structured_content LONGTEXT NOT NULL,
    pdf LONGBLOB NULL,
    version INT NOT NULL,
    total_experience_months INT NOT NULL,
    project_count INT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_cv_template FOREIGN KEY (template_id) REFERENCES cv_templates(id),
    INDEX idx_cv_candidate(candidate_id,updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE cv_owners (
    candidate_id BIGINT NOT NULL PRIMARY KEY,
    primary_cv_id BIGINT NULL,
    CONSTRAINT fk_cv_owner_primary FOREIGN KEY (primary_cv_id) REFERENCES cvs(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE cv_skills (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    cv_id BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    skill_name VARCHAR(150) NOT NULL,
    proficiency VARCHAR(20) NOT NULL,
    years_experience DECIMAL(4,1) NOT NULL,
    CONSTRAINT fk_skill_cv FOREIGN KEY (cv_id) REFERENCES cvs(id) ON DELETE CASCADE,
    CONSTRAINT uk_cv_skill UNIQUE(cv_id,skill_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE cv_revisions (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    cv_id BIGINT NOT NULL,
    version INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    snapshot LONGTEXT NOT NULL,
    pdf LONGBLOB NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_revision_cv FOREIGN KEY (cv_id) REFERENCES cvs(id) ON DELETE CASCADE,
    CONSTRAINT uk_cv_version UNIQUE(cv_id,version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
