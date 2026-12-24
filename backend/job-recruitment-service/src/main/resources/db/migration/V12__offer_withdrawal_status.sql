ALTER TABLE application_offers
    MODIFY COLUMN status ENUM(
        'DRAFT',
        'SENDING',
        'SENT',
        'ACCEPTED',
        'DECLINED',
        'FAILED',
        'EXPIRED',
        'WITHDRAWN'
    ) NOT NULL DEFAULT 'DRAFT';
