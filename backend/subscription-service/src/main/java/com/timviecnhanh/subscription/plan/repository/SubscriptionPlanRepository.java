package com.timviecnhanh.subscription.plan.repository;

import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/**
 * Repository truy vấn bảng {@code subscription_plans}.
 */
public interface SubscriptionPlanRepository extends JpaRepository<SubscriptionPlan, Long> {

    Optional<SubscriptionPlan> findByCode(String code);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM SubscriptionPlan p WHERE p.code = :code")
    Optional<SubscriptionPlan> findByCodeForUpdate(@Param("code") String code);

    boolean existsByCode(String code);

    List<SubscriptionPlan> findAllByIsActiveTrueOrderByPriceVndAsc();

    List<SubscriptionPlan> findAllByIsActiveTrueAndTargetRoleOrderByPriceVndAsc(PlanTargetRole targetRole);
}
