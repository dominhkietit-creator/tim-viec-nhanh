package com.timviecnhanh.subscription.payment.entity;

import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

/**
 * Entity ánh xạ bảng {@code payment_transactions} trong {@code tvn_sub_db}.
 * Lưu lịch sử giao dịch, mã đơn hàng duy nhất {@code orderCode} (khóa Idempotency)
 * và nguyên văn payload Webhook phục vụ đối soát, chống gian lận (FR-09 / UC-05).
 */
@Entity
@Table(name = "payment_transactions")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PaymentTransaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id", columnDefinition = "BIGINT UNSIGNED")
    private Long id;

    @Column(name = "user_id", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private Long userId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plan_id", nullable = false)
    private SubscriptionPlan plan;

    @Column(name = "order_code", nullable = false, unique = true, length = 80)
    private String orderCode;

    @Column(name = "amount_vnd", nullable = false, columnDefinition = "INT UNSIGNED")
    private Integer amountVnd;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false,
            columnDefinition = "ENUM('SANDBOX', 'VNPAY', 'MOMO', 'BANK_TRANSFER')")
    private PaymentMethod paymentMethod;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false,
            columnDefinition = "ENUM('PENDING', 'PAID', 'FAILED', 'REFUNDED')")
    private PaymentStatus status;

    @Column(name = "gateway_transaction_id", length = 120)
    private String gatewayTransactionId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "webhook_payload", columnDefinition = "JSON")
    private String webhookPayload;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.status == null) {
            this.status = PaymentStatus.PENDING;
        }
        if (this.paymentMethod == null) {
            this.paymentMethod = PaymentMethod.SANDBOX;
        }
    }

    /**
     * Chuyển trạng thái giao dịch qua bộ kiểm tra máy trạng thái tập trung (Tài liệu 4.3).
     * Ném {@link ErrorCode#INVALID_STATE_TRANSITION} nếu bước chuyển không hợp lệ.
     */
    public void transitionTo(PaymentStatus targetStatus) {
        if (!this.status.canTransitionTo(targetStatus)) {
            throw new BusinessException(
                    ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể chuyển trạng thái giao dịch từ " + this.status + " sang " + targetStatus);
        }
        this.status = targetStatus;
    }
}
