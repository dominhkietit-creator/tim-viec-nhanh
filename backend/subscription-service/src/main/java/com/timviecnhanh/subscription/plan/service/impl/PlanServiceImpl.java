package com.timviecnhanh.subscription.plan.service.impl;

import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.plan.dto.request.CreatePlanRequest;
import com.timviecnhanh.subscription.plan.dto.request.UpdatePlanRequest;
import com.timviecnhanh.subscription.plan.dto.response.PlanResponse;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.mapper.PlanMapper;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.plan.service.PlanService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Triển khai nghiệp vụ quản lý gói dịch vụ (FR-09 / RBAC A4).
 * Mọi hạn mức được cấu hình động trong bảng {@code subscription_plans}.
 */
@Service
@RequiredArgsConstructor
public class PlanServiceImpl implements PlanService {

    private final SubscriptionPlanRepository planRepository;
    private final PlanMapper planMapper;

    @Override
    @Transactional(readOnly = true)
    public List<PlanResponse> getActivePlans(PlanTargetRole targetRole) {
        List<SubscriptionPlan> plans = (targetRole == null)
                ? planRepository.findAllByIsActiveTrueOrderByPriceVndAsc()
                : planRepository.findAllByIsActiveTrueAndTargetRoleOrderByPriceVndAsc(targetRole);
        return plans.stream().map(planMapper::toResponse).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PlanResponse getActivePlanByCode(String code) {
        String normalizedCode = normalizeCode(code);
        SubscriptionPlan plan = planRepository.findByCode(normalizedCode)
                .filter(p -> Boolean.TRUE.equals(p.getIsActive()))
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.PLAN_NOT_FOUND,
                        "Không tìm thấy gói dịch vụ đang mở bán với mã: " + normalizedCode));
        return planMapper.toResponse(plan);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PlanResponse> getAllPlansForAdmin() {
        return planRepository.findAll(Sort.by(Sort.Direction.ASC, "targetRole", "priceVnd"))
                .stream()
                .map(planMapper::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public PlanResponse createPlan(CreatePlanRequest request) {
        String normalizedCode = normalizeCode(request.code());
        if (planRepository.existsByCode(normalizedCode)) {
            throw new BusinessException(
                    ErrorCode.CONFLICT,
                    "Mã gói dịch vụ '" + normalizedCode + "' đã tồn tại");
        }

        SubscriptionPlan plan = SubscriptionPlan.builder()
                .code(normalizedCode)
                .name(request.name().trim())
                .targetRole(request.targetRole())
                .priceVnd(request.priceVnd())
                .durationDays(request.durationDays())
                .maxMatchResults(request.maxMatchResults())
                .autoRematchEnabled(request.autoRematchEnabled())
                .allowPremiumCvTemplates(request.allowPremiumCvTemplates())
                .monthlyAiInterviews(request.monthlyAiInterviews())
                .bonusAiCredits(request.bonusAiCredits())
                .maxCandidateDiscoveryViews(request.maxCandidateDiscoveryViews())
                .maxActiveJobs(request.maxActiveJobs() != null
                        ? request.maxActiveJobs()
                        : (request.targetRole() == PlanTargetRole.RECRUITER ? 20 : 3))
                .isActive(request.isActive() != null ? request.isActive() : Boolean.TRUE)
                .build();

        return planMapper.toResponse(planRepository.save(plan));
    }

    @Override
    @Transactional
    public PlanResponse updatePlan(Long id, UpdatePlanRequest request) {
        SubscriptionPlan plan = findPlanOrThrow(id);

        plan.setName(request.name().trim());
        plan.setPriceVnd(request.priceVnd());
        plan.setDurationDays(request.durationDays());
        plan.setMaxMatchResults(request.maxMatchResults());
        plan.setAutoRematchEnabled(request.autoRematchEnabled());
        plan.setAllowPremiumCvTemplates(request.allowPremiumCvTemplates());
        plan.setMonthlyAiInterviews(request.monthlyAiInterviews());
        plan.setBonusAiCredits(request.bonusAiCredits());
        plan.setMaxCandidateDiscoveryViews(request.maxCandidateDiscoveryViews());
        plan.setMaxActiveJobs(request.maxActiveJobs() != null
                ? request.maxActiveJobs()
                : (plan.getTargetRole() == PlanTargetRole.RECRUITER ? 20 : 3));
        plan.setIsActive(request.isActive());

        return planMapper.toResponse(planRepository.save(plan));
    }

    @Override
    @Transactional
    public PlanResponse updatePlanStatus(Long id, boolean active) {
        SubscriptionPlan plan = findPlanOrThrow(id);
        plan.setIsActive(active);
        return planMapper.toResponse(planRepository.save(plan));
    }

    private SubscriptionPlan findPlanOrThrow(Long id) {
        return planRepository.findById(id)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.PLAN_NOT_FOUND,
                        "Không tìm thấy gói dịch vụ với id: " + id));
    }

    private String normalizeCode(String rawCode) {
        return rawCode == null ? "" : rawCode.trim().toUpperCase();
    }
}
