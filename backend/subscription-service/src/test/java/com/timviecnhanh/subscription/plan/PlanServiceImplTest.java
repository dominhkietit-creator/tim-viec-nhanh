package com.timviecnhanh.subscription.plan;

import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.plan.dto.request.CreatePlanRequest;
import com.timviecnhanh.subscription.plan.dto.request.UpdatePlanRequest;
import com.timviecnhanh.subscription.plan.dto.response.PlanResponse;
import com.timviecnhanh.subscription.plan.entity.SubscriptionPlan;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.mapper.PlanMapper;
import com.timviecnhanh.subscription.plan.repository.SubscriptionPlanRepository;
import com.timviecnhanh.subscription.plan.service.impl.PlanServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Kiểm thử đơn vị cho tầng nghiệp vụ PlanServiceImpl.
 */
@ExtendWith(MockitoExtension.class)
class PlanServiceImplTest {

    @Mock
    private SubscriptionPlanRepository planRepository;

    private PlanServiceImpl planService;

    @BeforeEach
    void setUp() {
        planService = new PlanServiceImpl(planRepository, new PlanMapper());
    }

    @Test
    @DisplayName("Lấy tất cả gói đang mở bán khi không truyền targetRole")
    void getActivePlansWithoutRoleShouldQueryAllActive() {
        SubscriptionPlan pro = samplePlan(2L, "PRO_STUDENT_MONTHLY", PlanTargetRole.CANDIDATE, true);
        when(planRepository.findAllByIsActiveTrueOrderByPriceVndAsc()).thenReturn(List.of(pro));

        List<PlanResponse> result = planService.getActivePlans(null);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).code()).isEqualTo("PRO_STUDENT_MONTHLY");
    }

    @Test
    @DisplayName("Lọc gói đang mở bán theo targetRole = RECRUITER")
    void getActivePlansWithRoleShouldFilterByRole() {
        SubscriptionPlan b2b = samplePlan(3L, "RECRUITER_BASIC", PlanTargetRole.RECRUITER, true);
        when(planRepository.findAllByIsActiveTrueAndTargetRoleOrderByPriceVndAsc(PlanTargetRole.RECRUITER))
                .thenReturn(List.of(b2b));

        List<PlanResponse> result = planService.getActivePlans(PlanTargetRole.RECRUITER);

        assertThat(result).hasSize(1);
        assertThat(result.get(0).targetRole()).isEqualTo(PlanTargetRole.RECRUITER);
    }

    @Test
    @DisplayName("Xem chi tiết gói bị ẩn (isActive = false) phải trả về PLAN_NOT_FOUND")
    void getActivePlanByCodeShouldRejectInactivePlan() {
        SubscriptionPlan hidden = samplePlan(9L, "OLD_PLAN", PlanTargetRole.CANDIDATE, false);
        when(planRepository.findByCode("OLD_PLAN")).thenReturn(Optional.of(hidden));

        assertThatThrownBy(() -> planService.getActivePlanByCode("old_plan"))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.PLAN_NOT_FOUND);
    }

    @Test
    @DisplayName("Admin tạo gói mới thành công và tự chuẩn hóa mã gói sang chữ in hoa")
    void createPlanShouldNormalizeCodeAndPersist() {
        CreatePlanRequest req = new CreatePlanRequest(
                "pro_yearly", "Pro Sinh viên (1 năm)", PlanTargetRole.CANDIDATE,
                390000, 365, 50, true, true, 15, 120, 0, true);

        when(planRepository.existsByCode("PRO_YEARLY")).thenReturn(false);
        when(planRepository.save(any(SubscriptionPlan.class))).thenAnswer(inv -> {
            SubscriptionPlan saved = inv.getArgument(0);
            saved.setId(10L);
            return saved;
        });

        PlanResponse created = planService.createPlan(req);

        assertThat(created.id()).isEqualTo(10L);
        assertThat(created.code()).isEqualTo("PRO_YEARLY");
        assertThat(created.priceVnd()).isEqualTo(390000);
    }

    @Test
    @DisplayName("Admin tạo gói không gửi maxActiveJobs sẽ nhận mặc định theo targetRole")
    void createPlanDefaultsActiveJobQuotaByTargetRole() {
        when(planRepository.existsByCode(any())).thenReturn(false);
        when(planRepository.save(any(SubscriptionPlan.class))).thenAnswer(inv -> inv.getArgument(0));

        CreatePlanRequest recruiterRequest = new CreatePlanRequest(
                "RECRUITER_NEW", "Gói tuyển dụng", PlanTargetRole.RECRUITER,
                100000, 30, 20, true, true, 5, 0, 0, null, true);
        CreatePlanRequest candidateRequest = new CreatePlanRequest(
                "CANDIDATE_NEW", "Gói ứng viên", PlanTargetRole.CANDIDATE,
                0, 30, 20, true, true, 5, 0, 0, null, true);

        assertThat(planService.createPlan(recruiterRequest).maxActiveJobs()).isEqualTo(20);
        assertThat(planService.createPlan(candidateRequest).maxActiveJobs()).isEqualTo(3);
    }

    @Test
    @DisplayName("Admin tạo gói trùng mã code phải ném lỗi CONFLICT (409)")
    void createPlanShouldThrowConflictWhenDuplicateCode() {
        CreatePlanRequest req = new CreatePlanRequest(
                "PRO_STUDENT_MONTHLY", "Trùng mã", PlanTargetRole.CANDIDATE,
                39000, 30, 50, true, true, 15, 10, 0, true);
        when(planRepository.existsByCode("PRO_STUDENT_MONTHLY")).thenReturn(true);

        assertThatThrownBy(() -> planService.createPlan(req))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.CONFLICT);
    }

    @Test
    @DisplayName("Admin cập nhật gói và đổi trạng thái mở bán thành công")
    void updatePlanAndToggleStatusShouldSucceed() {
        SubscriptionPlan existing = samplePlan(2L, "PRO_STUDENT_MONTHLY", PlanTargetRole.CANDIDATE, true);
        when(planRepository.findById(2L)).thenReturn(Optional.of(existing));
        when(planRepository.save(any(SubscriptionPlan.class))).thenAnswer(inv -> inv.getArgument(0));

        UpdatePlanRequest updateReq = new UpdatePlanRequest(
                "Pro Sinh viên (Cập nhật)", 45000, 30, 60, true, true, 20, 15, 0, true);
        PlanResponse updated = planService.updatePlan(2L, updateReq);
        assertThat(updated.priceVnd()).isEqualTo(45000);
        assertThat(updated.maxMatchResults()).isEqualTo(60);

        PlanResponse disabled = planService.updatePlanStatus(2L, false);
        assertThat(disabled.isActive()).isFalse();
        verify(planRepository, times(2)).findById(2L);
    }

    private SubscriptionPlan samplePlan(Long id, String code, PlanTargetRole role, boolean active) {
        return SubscriptionPlan.builder()
                .id(id)
                .code(code)
                .name("Gói mẫu " + code)
                .targetRole(role)
                .priceVnd(39000)
                .durationDays(30)
                .maxMatchResults(50)
                .autoRematchEnabled(true)
                .allowPremiumCvTemplates(true)
                .monthlyAiInterviews(15)
                .bonusAiCredits(10)
                .maxCandidateDiscoveryViews(0)
                .isActive(active)
                .build();
    }
}
