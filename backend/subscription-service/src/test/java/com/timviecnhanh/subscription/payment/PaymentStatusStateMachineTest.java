package com.timviecnhanh.subscription.payment;

import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.payment.entity.PaymentTransaction;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm thử đơn vị cho máy trạng thái PaymentStatus (Tài liệu Mục 4.3).
 */
class PaymentStatusStateMachineTest {

    @Test
    @DisplayName("Cho phép chuyển trạng thái hợp lệ: PENDING -> PAID -> REFUNDED và PENDING -> FAILED")
    void validTransitionsShouldBeAllowed() {
        assertThat(PaymentStatus.PENDING.canTransitionTo(PaymentStatus.PAID)).isTrue();
        assertThat(PaymentStatus.PENDING.canTransitionTo(PaymentStatus.FAILED)).isTrue();
        assertThat(PaymentStatus.PAID.canTransitionTo(PaymentStatus.REFUNDED)).isTrue();
    }

    @Test
    @DisplayName("Chặn mọi chuyển đổi trạng thái trái phép (FAILED -> PAID, REFUNDED -> PAID, PAID -> PENDING...)")
    void invalidTransitionsShouldBeRejected() {
        assertThat(PaymentStatus.PENDING.canTransitionTo(PaymentStatus.REFUNDED)).isFalse();
        assertThat(PaymentStatus.PAID.canTransitionTo(PaymentStatus.PENDING)).isFalse();
        assertThat(PaymentStatus.PAID.canTransitionTo(PaymentStatus.FAILED)).isFalse();
        assertThat(PaymentStatus.FAILED.canTransitionTo(PaymentStatus.PAID)).isFalse();
        assertThat(PaymentStatus.REFUNDED.canTransitionTo(PaymentStatus.PAID)).isFalse();
        assertThat(PaymentStatus.PENDING.canTransitionTo(null)).isFalse();
    }

    @Test
    @DisplayName("PaymentTransaction.transitionTo ném BusinessException(INVALID_STATE_TRANSITION) khi sai luồng")
    void entityTransitionToShouldThrowOnInvalidMove() {
        PaymentTransaction tx = PaymentTransaction.builder()
                .status(PaymentStatus.FAILED)
                .build();

        assertThatThrownBy(() -> tx.transitionTo(PaymentStatus.PAID))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);
    }
}
