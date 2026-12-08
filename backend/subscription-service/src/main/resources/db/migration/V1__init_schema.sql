-- ============================================================================
-- Flyway V1: Khởi tạo 3 bảng của Database tvn_sub_db (subscription-service)
-- Tham chiếu: Tài liệu Phân tích & Thiết kế Hệ thống v2.0 (Mục 5.5)
--             Tài liệu Đặc tả Thiết kế CSDL v1.0 (Bảng 14, 15, 16)
-- Nguyên tắc Database-per-Service: user_id chỉ lưu ID tham chiếu + Index,
-- không tạo Foreign Key chéo sang tvn_user_db.
-- ============================================================================

CREATE TABLE subscription_plans (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã gói dịch vụ',
    code VARCHAR(50) NOT NULL COMMENT 'Mã định danh kỹ thuật duy nhất (VD: FREE_CANDIDATE, PRO_STUDENT_MONTHLY)',
    name VARCHAR(100) NOT NULL COMMENT 'Tên hiển thị của gói dịch vụ',
    target_role ENUM('CANDIDATE', 'RECRUITER') NOT NULL COMMENT 'Đối tượng áp dụng: Ứng viên hoặc Nhà tuyển dụng',
    price_vnd INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Giá bán tính theo VNĐ',
    duration_days SMALLINT UNSIGNED NOT NULL DEFAULT 30 COMMENT 'Số ngày hiệu lực của gói',
    max_match_results SMALLINT UNSIGNED NOT NULL DEFAULT 5 COMMENT 'Số kết quả Matching tối đa được xem (Free: 5, Pro: 50)',
    auto_rematch_enabled BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Bật tự động tính lại Matching khi có JD mới',
    allow_premium_cv_templates BOOLEAN NOT NULL DEFAULT FALSE COMMENT 'Cho phép sử dụng mẫu CV cao cấp (is_premium = TRUE)',
    monthly_ai_interviews SMALLINT UNSIGNED NOT NULL DEFAULT 2 COMMENT 'Số phiên luyện phỏng vấn AI miễn phí mỗi tháng',
    bonus_ai_credits INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Số AI Credits tặng kèm khi kích hoạt gói',
    max_candidate_discovery_views SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Số lượt xem hồ sơ ứng viên/tháng (gói B2B)',
    is_active BOOLEAN NOT NULL DEFAULT TRUE COMMENT 'Trạng thái đang mở bán của gói',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm tạo gói',
    PRIMARY KEY (id),
    UNIQUE KEY uk_subscription_plans_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Cấu hình gói dịch vụ và hạn mức tính năng động';

CREATE TABLE user_subscriptions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã bản ghi đăng ký gói',
    user_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id từ tvn_user_db (không FK chéo DB)',
    plan_id BIGINT UNSIGNED NOT NULL COMMENT 'Gói dịch vụ đang áp dụng',
    status ENUM('ACTIVE', 'EXPIRED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE' COMMENT 'Trạng thái hiệu lực của gói',
    ai_credits_remaining INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Số dư AI Credits còn lại',
    start_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm bắt đầu hiệu lực',
    end_date TIMESTAMP NULL DEFAULT NULL COMMENT 'Thời điểm hết hạn gói',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm tạo bản ghi',
    PRIMARY KEY (id),
    INDEX idx_sub_active (user_id, status, end_date),
    CONSTRAINT fk_user_subscriptions_plan FOREIGN KEY (plan_id)
        REFERENCES subscription_plans (id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Gói dịch vụ đang hoạt động và lịch sử gói của người dùng';

CREATE TABLE payment_transactions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT 'Mã giao dịch nội bộ',
    user_id BIGINT UNSIGNED NOT NULL COMMENT 'Tham chiếu users.id từ tvn_user_db (không FK chéo DB)',
    plan_id BIGINT UNSIGNED NOT NULL COMMENT 'Gói dịch vụ được mua',
    order_code VARCHAR(80) NOT NULL COMMENT 'Mã đơn hàng duy nhất (khóa Idempotency chống xử lý trùng webhook)',
    amount_vnd INT UNSIGNED NOT NULL COMMENT 'Số tiền thanh toán thực tế tính theo VNĐ',
    payment_method ENUM('SANDBOX', 'VNPAY', 'MOMO', 'BANK_TRANSFER') NOT NULL DEFAULT 'SANDBOX' COMMENT 'Kênh thanh toán',
    status ENUM('PENDING', 'PAID', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'PENDING' COMMENT 'Trạng thái giao dịch',
    gateway_transaction_id VARCHAR(120) NULL DEFAULT NULL COMMENT 'Mã giao dịch đối chiếu từ cổng thanh toán',
    webhook_payload JSON NULL DEFAULT NULL COMMENT 'Nguyên văn dữ liệu callback từ cổng thanh toán phục vụ kiểm toán',
    paid_at TIMESTAMP NULL DEFAULT NULL COMMENT 'Thời điểm xác nhận thanh toán thành công',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT 'Thời điểm khởi tạo đơn hàng',
    PRIMARY KEY (id),
    UNIQUE KEY uk_payment_transactions_order_code (order_code),
    INDEX idx_payment_user_created (user_id, created_at),
    CONSTRAINT fk_payment_transactions_plan FOREIGN KEY (plan_id)
        REFERENCES subscription_plans (id)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Lịch sử giao dịch thanh toán và đối soát Webhook';
