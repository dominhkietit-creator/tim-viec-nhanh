CREATE TABLE IF NOT EXISTS candidate_profiles (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    university VARCHAR(150),
    major VARCHAR(120),
    education_level VARCHAR(20),
    graduation_year INT,
    desired_position VARCHAR(150),
    desired_location VARCHAR(100),
    desired_work_type VARCHAR(30),
    expected_salary_min INT,
    expected_salary_max INT,
    bio TEXT,
    consent_cv_analysis BOOLEAN NOT NULL DEFAULT FALSE,
    consent_recruiter_discovery BOOLEAN NOT NULL DEFAULT FALSE,
    consent_updated_at DATETIME(6),
    created_at DATETIME(6),
    updated_at DATETIME(6),
    UNIQUE KEY uk_candidate_profiles_user(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE candidate_profiles
    ADD COLUMN github_url VARCHAR(500) NULL,
    ADD COLUMN linkedin_url VARCHAR(500) NULL,
    ADD COLUMN portfolio_url VARCHAR(500) NULL,
    ADD COLUMN personal_website VARCHAR(500) NULL,
    ADD COLUMN career_industry VARCHAR(150) NULL,
    ADD COLUMN career_availability VARCHAR(30) NULL,
    ADD COLUMN open_to_work BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE candidate_work_experience (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    company VARCHAR(200) NOT NULL,
    position VARCHAR(150) NOT NULL,
    employment_type VARCHAR(30),
    location VARCHAR(150),
    start_date DATE,
    end_date DATE,
    currently_working BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    achievements TEXT,
    skills TEXT,
    display_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    INDEX idx_candidate_work_user (user_id, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE candidate_education (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    institution VARCHAR(200) NOT NULL,
    degree VARCHAR(150),
    major VARCHAR(150),
    start_date DATE,
    end_date DATE,
    gpa VARCHAR(20),
    description TEXT,
    display_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    INDEX idx_candidate_education_user (user_id, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE candidate_projects (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    project_name VARCHAR(200) NOT NULL,
    role VARCHAR(150),
    description TEXT,
    technologies TEXT,
    project_url VARCHAR(500),
    repository_url VARCHAR(500),
    start_date DATE,
    end_date DATE,
    achievements TEXT,
    display_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    INDEX idx_candidate_project_user (user_id, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE candidate_certifications (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    certificate_name VARCHAR(200) NOT NULL,
    organization VARCHAR(200),
    issue_date DATE,
    expiration_date DATE,
    credential_id VARCHAR(200),
    credential_url VARCHAR(500),
    display_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    INDEX idx_candidate_cert_user (user_id, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE candidate_languages (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    language VARCHAR(100) NOT NULL,
    proficiency VARCHAR(30),
    certificate VARCHAR(200),
    display_order INT NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    INDEX idx_candidate_language_user (user_id, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
