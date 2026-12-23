ALTER TABLE jobs
    ADD COLUMN salary_tiers JSON NULL AFTER salary_max;
