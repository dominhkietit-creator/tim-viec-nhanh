ALTER TABLE application_offers
    ADD COLUMN withdrawal_reason VARCHAR(2000) NULL,
    ADD COLUMN withdrawn_by_user_id BIGINT UNSIGNED NULL,
    ADD COLUMN withdrawn_at TIMESTAMP(6) NULL;
