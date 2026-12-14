package com.timviecnhanh.subscription.payment.repository;

import com.timviecnhanh.subscription.payment.entity.PaymentTransaction;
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

    Optional<PaymentTransaction> findByOrderCode(String orderCode);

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
}
