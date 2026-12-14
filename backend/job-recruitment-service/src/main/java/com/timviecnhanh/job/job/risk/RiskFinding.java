package com.timviecnhanh.job.job.risk;

/**
 * Kết quả phát hiện từ một quy tắc kiểm tra rủi ro đơn lẻ.
 *
 * @param score         Điểm cộng thận trọng của dấu hiệu.
 * @param signalMessage Lý do minh bạch hiển thị cho ứng viên (KHÔNG kết luận là lừa đảo).
 */
public record RiskFinding(int score, String signalMessage) {
}
