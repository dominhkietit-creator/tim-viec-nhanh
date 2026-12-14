package com.timviecnhanh.subscription.payment;

import com.timviecnhanh.subscription.payment.dto.request.PaymentWebhookRequest;
import com.timviecnhanh.subscription.payment.entity.PaymentTransaction;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.gateway.SandboxPaymentGateway;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiểm thử đơn vị cho SandboxPaymentGateway (tạo URL và xác minh chữ ký HMAC-SHA256).
 */
class SandboxPaymentGatewayTest {

    private SandboxPaymentGateway gateway;

    @BeforeEach
    void setUp() {
        gateway = new SandboxPaymentGateway("unit-test-secret-key", "http://localhost:3000/pricing/result");
    }

    @Test
    @DisplayName("Tạo URL thanh toán Sandbox chứa đủ orderCode, amountVnd và method=SANDBOX")
    void createPaymentUrlShouldIncludeQueryParams() {
        PaymentTransaction tx = PaymentTransaction.builder()
                .orderCode("TVN20261208ABC1234567")
                .amountVnd(39000)
                .paymentMethod(PaymentMethod.SANDBOX)
                .build();

        String url = gateway.createPaymentUrl(tx);

        assertThat(url).startsWith("http://localhost:3000/pricing/result");
        assertThat(url).contains("orderCode=TVN20261208ABC1234567");
        assertThat(url).contains("amountVnd=39000");
        assertThat(url).contains("method=SANDBOX");
    }

    @Test
    @DisplayName("Xác minh chữ ký HMAC-SHA256 hợp lệ thành công và từ chối nếu dữ liệu bị sửa")
    void verifySignatureShouldAcceptValidAndRejectTamperedPayload() {
        String sig = gateway.signPayload("TVN20261208001", 39000, "SBX-999", "SUCCESS");

        PaymentWebhookRequest valid = new PaymentWebhookRequest(
                "TVN20261208001", 39000, "SBX-999", "SUCCESS", PaymentMethod.SANDBOX, sig);
        assertThat(gateway.verifyWebhookSignature(valid)).isTrue();

        // Kẻ gian sửa số tiền từ 39000 -> 1000
        PaymentWebhookRequest tamperedAmount = new PaymentWebhookRequest(
                "TVN20261208001", 1000, "SBX-999", "SUCCESS", PaymentMethod.SANDBOX, sig);
        assertThat(gateway.verifyWebhookSignature(tamperedAmount)).isFalse();

        // Sai chữ ký
        PaymentWebhookRequest wrongSig = new PaymentWebhookRequest(
                "TVN20261208001", 39000, "SBX-999", "SUCCESS", PaymentMethod.SANDBOX, "deadbeef");
        assertThat(gateway.verifyWebhookSignature(wrongSig)).isFalse();
    }
}
