ALTER TABLE applications
    ADD COLUMN shortlisted TINYINT(1) NOT NULL DEFAULT 0 AFTER status,
    ADD COLUMN rating TINYINT UNSIGNED NULL AFTER shortlisted,
    ADD COLUMN internal_notes TEXT NULL AFTER rating,
    ADD COLUMN ai_match_score TINYINT UNSIGNED NULL AFTER internal_notes,
    ADD COLUMN status_history JSON NULL AFTER ai_match_score;
