-- ============================================================================
-- Flyway V2: Dữ liệu khởi tạo mẫu (Seed Data) cho 3 gói dịch vụ chuẩn MVP
-- Tham chiếu: Tài liệu Phân tích & Thiết kế Hệ thống v2.0 (Mục 5.6)
--             Tài liệu Đặc tả Thiết kế CSDL v1.0 (Mục 4.1)
-- ============================================================================

INSERT INTO subscription_plans (
    code,
    name,
    target_role,
    price_vnd,
    duration_days,
    max_match_results,
    auto_rematch_enabled,
    allow_premium_cv_templates,
    monthly_ai_interviews,
    bonus_ai_credits,
    max_candidate_discovery_views,
    is_active
) VALUES
(
    'FREE_CANDIDATE',
    'Miễn phí (Sinh viên)',
    'CANDIDATE',
    0,
    30,
    5,
    FALSE,
    FALSE,
    2,
    0,
    0,
    TRUE
),
(
    'PRO_STUDENT_MONTHLY',
    'Pro Sinh viên (1 tháng)',
    'CANDIDATE',
    39000,
    30,
    50,
    TRUE,
    TRUE,
    15,
    10,
    0,
    TRUE
),
(
    'RECRUITER_BASIC',
    'Doanh nghiệp Cơ bản',
    'RECRUITER',
    500000,
    30,
    0,
    FALSE,
    FALSE,
    0,
    0,
    50,
    TRUE
);
