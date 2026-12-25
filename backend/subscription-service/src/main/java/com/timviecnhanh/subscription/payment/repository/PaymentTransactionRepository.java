package com.timviecnhanh.subscription.payment.repository;

import com.timviecnhanh.subscription.payment.entity.PaymentTransaction;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/**
 * Repository truy vấn bảng {@code payment_transactions}.
 */
public interface PaymentTransactionRepository extends JpaRepository<PaymentTransaction, Long> {

    @EntityGraph(attributePaths = "plan")
    Optional<PaymentTransaction> findByOrderCodeAndUserId(String orderCode, Long userId);

    @EntityGraph(attributePaths = "plan")
    @Query("""
            SELECT pt FROM PaymentTransaction pt
            WHERE pt.userId = :userId
              AND pt.plan.id = :planId
              AND pt.status = :status
            ORDER BY pt.createdAt DESC, pt.id DESC
            """)
    Page<PaymentTransaction> findPendingForUserAndPlan(
            @Param("userId") Long userId,
            @Param("planId") Long planId,
            @Param("status") PaymentStatus status,
            Pageable pageable);

    /**
     * Truy vấn giao dịch kèm khóa bi quan (SELECT ... FOR UPDATE) phục vụ đối soát Webhook (Tài liệu 6.3.3).
     * Đảm bảo Idempotency tuyệt đối khi cổng thanh toán gửi đồng thời nhiều callback trùng lặp.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = "plan")
    @Query("SELECT pt FROM PaymentTransaction pt WHERE pt.orderCode = :orderCode")
    Optional<PaymentTransaction> findByOrderCodeForUpdate(@Param("orderCode") String orderCode);

    @EntityGraph(attributePaths = "plan")
    Page<PaymentTransaction> findAllByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    @EntityGraph(attributePaths = "plan")
    @Query("""
            SELECT tx FROM PaymentTransaction tx
            WHERE (:userId IS NULL OR tx.userId = :userId)
              AND (:orderCode IS NULL OR tx.orderCode = :orderCode)
              AND (:gatewayRef IS NULL OR tx.gatewayTransactionId = :gatewayRef)
              AND (:status IS NULL OR tx.status = :status)
              AND (:method IS NULL OR tx.paymentMethod = :method)
            ORDER BY tx.createdAt DESC, tx.id DESC
            """)
    Page<PaymentTransaction> findForReconciliation(@Param("userId") Long userId,
            @Param("orderCode") String orderCode, @Param("gatewayRef") String gatewayRef,
            @Param("status") PaymentStatus status, @Param("method") PaymentMethod method, Pageable pageable);
}
