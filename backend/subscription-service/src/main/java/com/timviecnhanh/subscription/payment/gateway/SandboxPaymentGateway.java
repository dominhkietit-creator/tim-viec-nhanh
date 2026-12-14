package com.timviecnhanh.subscription.payment.gateway;

import com.timviecnhanh.subscription.payment.dto.request.PaymentWebhookRequest;
import com.timviecnhanh.subscription.payment.entity.PaymentTransaction;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HexFormat;

/**
 * Triển khai cổng thanh toán Sandbox cho giai đoạn MVP và demo cuộc thi.
 * Sử dụng chữ ký HMAC-SHA256 và so sánh constant-time ({@link MessageDigest#isEqual})
 * để mô phỏng đúng chuẩn bảo mật đối soát Webhook của các cổng thanh toán thật.
 */
@Component
public class SandboxPaymentGateway implements PaymentGateway {

    private static final String HMAC_SHA256 = "HmacSHA256";

    private final String sandboxSecret;
    private final String returnBaseUrl;

    public SandboxPaymentGateway(
            @Value("${app.payment.sandbox-secret}") String sandboxSecret,
            @Value("${app.payment.return-base-url}") String returnBaseUrl) {
        this.sandboxSecret = sandboxSecret;
        this.returnBaseUrl = returnBaseUrl;
    }

    @Override
    public PaymentMethod supportedMethod() {
        return PaymentMethod.SANDBOX;
    }

    @Override
    public String createPaymentUrl(PaymentTransaction transaction) {
        return UriComponentsBuilder.fromUriString(returnBaseUrl)
                .queryParam("orderCode", transaction.getOrderCode())
                .queryParam("amountVnd", transaction.getAmountVnd())
                .queryParam("method", PaymentMethod.SANDBOX.name())
                .build()
                .toUriString();
    }

    @Override
    public boolean verifyWebhookSignature(PaymentWebhookRequest webhook) {
        if (webhook == null || webhook.signature() == null || webhook.signature().isBlank()) {
            return false;
        }
        String expectedSignature = signPayload(
                webhook.orderCode(),
                webhook.amountVnd(),
                webhook.gatewayTransactionId(),
                webhook.resultCode());
        return MessageDigest.isEqual(
                expectedSignature.getBytes(StandardCharsets.UTF_8),
                webhook.signature().trim().toLowerCase().getBytes(StandardCharsets.UTF_8));
    }

    /**
     * Ký chuỗi dữ liệu chuẩn hóa {@code orderCode|amountVnd|gatewayTransactionId|resultCode} bằng HMAC-SHA256.
     */
    public String signPayload(
            String orderCode,
            Integer amountVnd,
            String gatewayTransactionId,
            String resultCode) {
        String rawData = String.join("|",
                nullSafe(orderCode),
                amountVnd == null ? "" : String.valueOf(amountVnd),
                nullSafe(gatewayTransactionId),
                nullSafe(resultCode));
        try {
            Mac mac = Mac.getInstance(HMAC_SHA256);
            SecretKeySpec keySpec = new SecretKeySpec(sandboxSecret.getBytes(StandardCharsets.UTF_8), HMAC_SHA256);
            mac.init(keySpec);
            byte[] digest = mac.doFinal(rawData.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (GeneralSecurityException ex) {
            throw new IllegalStateException("Không thể khởi tạo thuật toán ký HMAC-SHA256", ex);
        }
    }

    private String nullSafe(String value) {
        return value == null ? "" : value.trim();
    }
}
