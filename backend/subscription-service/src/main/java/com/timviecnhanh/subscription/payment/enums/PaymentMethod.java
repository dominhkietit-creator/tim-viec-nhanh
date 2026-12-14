package com.timviecnhanh.subscription.payment.enums;

/**
 * Kênh thanh toán hỗ trợ trong hệ thống (Bảng payment_transactions.payment_method).
 * MVP triển khai SANDBOX; kiến trúc Strategy sẵn sàng mở rộng VNPAY, MOMO, BANK_TRANSFER.
 */
public enum PaymentMethod {
    SANDBOX,
    VNPAY,
    MOMO,
    BANK_TRANSFER
}
