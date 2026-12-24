package com.timviecnhanh.job.job.risk;

/**
 * Kết quả phát hiện từ một quy tắc kiểm tra rủi ro đơn lẻ.
 *
 * @param score         Điểm cộng thận trọng của dấu hiệu.
 * @param signalMessage Lý do minh bạch hiển thị cho ứng viên (KHÔNG kết luận là lừa đảo).
 */
public record RiskFinding(
        int score,
        String signalMessage,
        String signalCode,
        String category,
        String severity,
        String title,
        String explanation,
        String recommendation
) {
    public RiskFinding(int score,String signalMessage) {
        this(score,signalMessage,"UNCLASSIFIED","CONTEXT","MEDIUM",
                "Dấu hiệu cần lưu ý",signalMessage,
                "Kiểm tra thông tin doanh nghiệp và xác nhận điều khoản trước khi ứng tuyển.");
    }
    public RiskFinding(int score,String signalMessage,String signalCode,String category) {
        this(score,signalMessage,signalCode,normalizedCategory(signalCode,category),
                score>=4?"HIGH":score>=2?"MEDIUM":"LOW",
                titleFor(signalCode),signalMessage,recommendationFor(signalCode));
    }
    public RiskFinding(int score,String signalMessage,String signalCode,String category,String severity) {
        this(score,signalMessage,signalCode,normalizedCategory(signalCode,category),severity,
                titleFor(signalCode),signalMessage,recommendationFor(signalCode));
    }

    private static String normalizedCategory(String code, String fallback) {
        return switch (code) {
            case "COMPANY_UNVERIFIED", "MISSING_TAX_CODE", "MISSING_VERIFICATION_LINK",
                    "PERSONAL_EMAIL_CONTACT" -> "COMPANY_VERIFICATION";
            case "JOB_DESCRIPTION_QUALITY" -> "JOB_QUALITY";
            case "FINANCIAL_REQUEST", "SENSITIVE_INFORMATION_REQUEST", "SUSPICIOUS_TASK_SCHEME",
                    "RECRUITMENT_CHAIN", "UNREALISTIC_COMPENSATION", "MULTIPLE_OPEN_REPORTS"
                    -> "CONTENT_RISK";
            default -> fallback;
        };
    }

    private static String titleFor(String code) {
        return switch (code) {
            case "FINANCIAL_REQUEST" -> "Yêu cầu tài chính trước khi làm việc";
            case "SENSITIVE_INFORMATION_REQUEST" -> "Yêu cầu thông tin bảo mật";
            case "SUSPICIOUS_TASK_SCHEME" -> "Thu nhập gắn với nạp tiền hoặc nhiệm vụ";
            case "RECRUITMENT_CHAIN" -> "Thu nhập phụ thuộc tuyển thêm người";
            case "UNREALISTIC_COMPENSATION" -> "Điều kiện thu nhập cần xác minh";
            case "JOB_DESCRIPTION_QUALITY" -> "Mô tả công việc còn thiếu thông tin";
            case "COMPANY_UNVERIFIED", "MISSING_TAX_CODE", "MISSING_VERIFICATION_LINK",
                    "PERSONAL_EMAIL_CONTACT" -> "Thông tin doanh nghiệp hoặc liên hệ cần đối chiếu";
            case "MULTIPLE_OPEN_REPORTS" -> "Có báo cáo đang chờ xử lý";
            default -> "Dấu hiệu cần lưu ý";
        };
    }

    private static String recommendationFor(String code) {
        return switch (code) {
            case "FINANCIAL_REQUEST" -> "Không chuyển tiền, đặt cọc hoặc mua hàng trước khi xác minh độc lập điều kiện tuyển dụng.";
            case "SENSITIVE_INFORMATION_REQUEST" -> "Không chia sẻ OTP, mật khẩu, mã PIN hoặc thông tin thẻ trong quy trình tuyển dụng.";
            case "SUSPICIOUS_TASK_SCHEME" -> "Không nạp tiền để mở nhiệm vụ; xác minh cách tính và nguồn trả thu nhập.";
            case "RECRUITMENT_CHAIN" -> "Làm rõ công việc và nguồn thu; không dựa vào hoa hồng tuyển thêm người nếu chưa được giải thích.";
            case "UNREALISTIC_COMPENSATION" -> "Xác nhận mức thu nhập, thời gian, trách nhiệm và điều kiện chi trả bằng văn bản.";
            case "JOB_DESCRIPTION_QUALITY" -> "Đề nghị làm rõ nhiệm vụ, yêu cầu, địa điểm và điều kiện làm việc.";
            default -> "Đối chiếu thông tin doanh nghiệp và kênh liên hệ trước khi ứng tuyển.";
        };
    }
}
