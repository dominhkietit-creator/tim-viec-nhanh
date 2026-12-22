package com.timviecnhanh.subscription.payment.service;

import com.timviecnhanh.subscription.common.dto.PageResponse;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import com.timviecnhanh.subscription.payment.repository.PaymentTransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;

@Service
@RequiredArgsConstructor
public class PaymentReconciliationService {
    private final PaymentTransactionRepository transactions;

    public record Transaction(Long id, Long userId, String orderCode, String planCode, String planName,
            Integer amountVnd, PaymentMethod paymentMethod, PaymentStatus status,
            String gatewayTransactionId, Instant createdAt, Instant paidAt) {}

    @Transactional(readOnly = true)
    public PageResponse<Transaction> list(Long userId, String orderCode, String gatewayTransactionId,
            PaymentStatus status, PaymentMethod method, int page, int size) {
        var pageable = PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size));
        return PageResponse.from(transactions.findForReconciliation(userId, trimFilter(orderCode),
                trimFilter(gatewayTransactionId), status, method, pageable)
                .map(tx -> new Transaction(tx.getId(), tx.getUserId(), tx.getOrderCode(), tx.getPlan().getCode(),
                        tx.getPlan().getName(), tx.getAmountVnd(), tx.getPaymentMethod(), tx.getStatus(),
                        tx.getGatewayTransactionId(), tx.getCreatedAt(), tx.getPaidAt())));
    }

    private static String trimFilter(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
