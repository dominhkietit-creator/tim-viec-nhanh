ALTER TABLE candidate_profiles
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE candidate_work_experience
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE candidate_education
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE candidate_projects
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE candidate_certifications
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;

ALTER TABLE candidate_languages
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0;
