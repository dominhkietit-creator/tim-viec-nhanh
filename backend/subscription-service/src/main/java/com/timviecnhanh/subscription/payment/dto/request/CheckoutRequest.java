package com.timviecnhanh.subscription.payment.dto.request;

import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Dữ liệu đầu vào khi người dùng khởi tạo giao dịch nâng cấp gói ({@code POST /api/payments/checkout}).
 * Bảo mật: tuyệt đối KHÔNG nhận số tiền từ client; số tiền luôn lấy trực tiếp từ {@code subscription_plans.price_vnd}.
 */
public record CheckoutRequest(
        @NotBlank(message = "Mã gói dịch vụ (planCode) không được để trống")
        @Size(max = 50, message = "Mã gói dịch vụ tối đa 50 ký tự")
        String planCode,

        PaymentMethod paymentMethod
) {
}
