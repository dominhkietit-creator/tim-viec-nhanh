ALTER TABLE subscription_plans
    ADD COLUMN max_active_jobs SMALLINT UNSIGNED NOT NULL DEFAULT 3 AFTER max_candidate_discovery_views;

UPDATE subscription_plans
SET max_active_jobs = CASE
    WHEN target_role = 'RECRUITER' THEN 20
    ELSE 3
END;
