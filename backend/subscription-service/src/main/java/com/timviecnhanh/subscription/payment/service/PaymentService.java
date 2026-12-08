package com.timviecnhanh.subscription.payment.service;

import com.timviecnhanh.subscription.common.dto.PageResponse;
import com.timviecnhanh.subscription.common.security.CurrentUser;
import com.timviecnhanh.subscription.payment.dto.request.CheckoutRequest;
import com.timviecnhanh.subscription.payment.dto.response.CheckoutResponse;
import com.timviecnhanh.subscription.payment.dto.response.PaymentTransactionResponse;

/**
 * Giao diện nghiệp vụ thanh toán nâng cấp gói dịch vụ (FR-09 / UC-05).
 */
public interface PaymentService {

    /**
     * Khởi tạo giao dịch thanh toán ở trạng thái PENDING và trả về đường dẫn thanh toán từ PaymentGateway.
     */
    CheckoutResponse checkout(CurrentUser currentUser, CheckoutRequest request);

    /**
     * Lấy lịch sử giao dịch thanh toán có phân trang của chính người dùng đang đăng nhập.
     */
    PageResponse<PaymentTransactionResponse> getMyPayments(Long userId, int page, int size);
}
