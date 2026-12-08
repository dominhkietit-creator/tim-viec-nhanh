package com.timviecnhanh.subscription.plan;

import com.timviecnhanh.subscription.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.subscription.common.security.SecurityConstants;
import com.timviecnhanh.subscription.config.SecurityConfig;
import com.timviecnhanh.subscription.plan.controller.AdminPlanController;
import com.timviecnhanh.subscription.plan.controller.PlanController;
import com.timviecnhanh.subscription.plan.dto.response.PlanResponse;
import com.timviecnhanh.subscription.plan.enums.PlanTargetRole;
import com.timviecnhanh.subscription.plan.service.PlanService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc cho PlanController (Public) và AdminPlanController (ADMIN).
 */
@WebMvcTest(controllers = {PlanController.class, AdminPlanController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class PlanControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PlanService planService;

    @Test
    @DisplayName("GET /api/plans công khai không cần đăng nhập và trả về danh sách gói")
    void publicGetPlansShouldReturn200() throws Exception {
        PlanResponse pro = PlanResponse.builder()
                .id(2L)
                .code("PRO_STUDENT_MONTHLY")
                .name("Pro Sinh viên (1 tháng)")
                .targetRole(PlanTargetRole.CANDIDATE)
                .priceVnd(39000)
                .maxMatchResults(50)
                .isActive(true)
                .build();
        when(planService.getActivePlans(PlanTargetRole.CANDIDATE)).thenReturn(List.of(pro));

        mockMvc.perform(get("/api/plans").param("targetRole", "CANDIDATE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data[0].code").value("PRO_STUDENT_MONTHLY"))
                .andExpect(jsonPath("$.data[0].priceVnd").value(39000));
    }

    @Test
    @DisplayName("GET /api/plans với targetRole không hợp lệ trả về 400")
    void publicGetPlansWithInvalidRoleShouldReturn400() throws Exception {
        mockMvc.perform(get("/api/plans").param("targetRole", "INVALID_ROLE"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("SUB_400_REQUEST"));
    }

    @Test
    @DisplayName("POST /api/admin/plans bị chặn 403 nếu vai trò là CANDIDATE")
    void adminCreatePlanShouldReturn403ForCandidate() throws Exception {
        mockMvc.perform(post("/api/admin/plans")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("SUB_403"));
    }

    @Test
    @DisplayName("POST /api/admin/plans với dữ liệu sai validate trả về 400 kèm danh sách trường lỗi")
    void adminCreatePlanWithInvalidBodyShouldReturn400() throws Exception {
        mockMvc.perform(post("/api/admin/plans")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"bad code!\",\"priceVnd\":-1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("SUB_400_VALIDATION"))
                .andExpect(jsonPath("$.data.code").exists())
                .andExpect(jsonPath("$.data.priceVnd").exists());
    }

    @Test
    @DisplayName("POST /api/admin/plans với ADMIN và payload hợp lệ trả về 201 Created")
    void adminCreatePlanWithValidBodyShouldReturn201() throws Exception {
        PlanResponse created = PlanResponse.builder()
                .id(4L)
                .code("PRO_QUARTERLY")
                .name("Pro Sinh viên (3 tháng)")
                .targetRole(PlanTargetRole.CANDIDATE)
                .priceVnd(99000)
                .isActive(true)
                .build();
        when(planService.createPlan(any())).thenReturn(created);

        String payload = """
                {
                  "code": "PRO_QUARTERLY",
                  "name": "Pro Sinh viên (3 tháng)",
                  "targetRole": "CANDIDATE",
                  "priceVnd": 99000,
                  "durationDays": 90,
                  "maxMatchResults": 50,
                  "autoRematchEnabled": true,
                  "allowPremiumCvTemplates": true,
                  "monthlyAiInterviews": 15,
                  "bonusAiCredits": 35,
                  "maxCandidateDiscoveryViews": 0,
                  "isActive": true
                }
                """;

        mockMvc.perform(post("/api/admin/plans")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.code").value("PRO_QUARTERLY"));
    }

    @Test
    @DisplayName("PATCH /api/admin/plans/{id}/status bật/tắt trạng thái gói thành công với ADMIN")
    void adminTogglePlanStatusShouldReturn200() throws Exception {
        PlanResponse updated = PlanResponse.builder()
                .id(2L)
                .code("PRO_STUDENT_MONTHLY")
                .isActive(false)
                .build();
        when(planService.updatePlanStatus(2L, false)).thenReturn(updated);

        mockMvc.perform(patch("/api/admin/plans/2/status")
                        .param("active", "false")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.isActive").value(false));
    }
}
