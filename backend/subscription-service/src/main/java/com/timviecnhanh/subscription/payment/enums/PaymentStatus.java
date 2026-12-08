package com.timviecnhanh.subscription.payment.enums;

import java.util.EnumSet;
import java.util.Set;

/**
 * Vòng đời trạng thái của giao dịch thanh toán (Sơ đồ trạng thái — Tài liệu Mục 4.3).
 * <p>
 * Quy tắc chuyển đổi hợp lệ duy nhất:
 * <ul>
 *     <li>{@code PENDING -> PAID} (chỉ qua xác thực chữ ký Webhook hợp lệ)</li>
 *     <li>{@code PENDING -> FAILED} (sai chữ ký / lỗi cổng / hủy / timeout)</li>
 *     <li>{@code PAID -> REFUNDED} (hoàn tiền)</li>
 * </ul>
 * Mọi chuyển đổi khác đều bị chặn tập trung qua {@link #canTransitionTo(PaymentStatus)}.
 */
public enum PaymentStatus {
    PENDING,
    PAID,
    FAILED,
    REFUNDED;

    /**
     * Kiểm tra tính hợp lệ khi chuyển từ trạng thái hiện tại sang {@code target}.
     */
    public boolean canTransitionTo(PaymentStatus target) {
        if (target == null) {
            return false;
        }
        return allowedTransitions().contains(target);
    }

    private Set<PaymentStatus> allowedTransitions() {
        return switch (this) {
            case PENDING -> EnumSet.of(PAID, FAILED);
            case PAID -> EnumSet.of(REFUNDED);
            case FAILED, REFUNDED -> EnumSet.noneOf(PaymentStatus.class);
        };
    }
}
