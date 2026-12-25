ALTER TABLE application_interviews
    ADD COLUMN candidate_response ENUM('PENDING','CONFIRMED','DECLINED') NULL AFTER status,
    ADD COLUMN candidate_response_reason VARCHAR(2000) NULL AFTER candidate_response,
    ADD COLUMN candidate_response_at TIMESTAMP(6) NULL AFTER candidate_response_reason,
    ADD INDEX idx_application_interviews_candidate_response (candidate_response);
