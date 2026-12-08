package com.timviecnhanh.subscription.plan.repository;

import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

/**
 * Repository truy vấn bảng {@code subscription_plans}.
 */
public interface SubscriptionPlanRepository extends JpaRepository<SubscriptionPlan, Long> {

    Optional<SubscriptionPlan> findByCode(String code);

    boolean existsByCode(String code);

    List<SubscriptionPlan> findAllByIsActiveTrueOrderByPriceVndAsc();

    List<SubscriptionPlan> findAllByIsActiveTrueAndTargetRoleOrderByPriceVndAsc(PlanTargetRole targetRole);
}
