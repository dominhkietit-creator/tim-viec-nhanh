ALTER TABLE applications
    ADD INDEX idx_applications_applied_at (applied_at),
    ADD INDEX idx_applications_job_status_applied (job_id, status, applied_at);

ALTER TABLE jobs
    ADD INDEX idx_jobs_company_status_expiry (company_id, status, expires_at),
    ADD INDEX idx_jobs_company_updated (company_id, updated_at);
