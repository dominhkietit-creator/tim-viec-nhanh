package com.timviecnhanh.job.skill;

import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.common.security.SecurityConstants;
import com.timviecnhanh.job.config.SecurityConfig;
import com.timviecnhanh.job.internal.controller.InternalSkillController;
import com.timviecnhanh.job.skill.controller.AdminSkillController;
import com.timviecnhanh.job.skill.controller.SkillController;
import com.timviecnhanh.job.skill.dto.response.SkillResponse;
import com.timviecnhanh.job.skill.enums.SkillCategory;
import com.timviecnhanh.job.skill.service.SkillService;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc cho SkillController (Public), AdminSkillController (ADMIN) và InternalSkillController.
 */
@WebMvcTest(controllers = {SkillController.class, AdminSkillController.class, InternalSkillController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class SkillControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private SkillService skillService;

    @Test
    @DisplayName("GET /api/skills công khai không cần đăng nhập và trả danh sách kỹ năng")
    void publicSearchSkillsShouldReturn200() throws Exception {
        SkillResponse java = SkillResponse.builder()
                .id(1L).name("Java").normalizedName("java")
                .category(SkillCategory.TECHNICAL).aliases(List.of("JDK")).build();
        when(skillService.searchSkills("java", SkillCategory.TECHNICAL)).thenReturn(List.of(java));

        mockMvc.perform(get("/api/skills")
                        .param("keyword", "java")
                        .param("category", "TECHNICAL"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data[0].normalizedName").value("java"));
    }

    @Test
    @DisplayName("POST /api/admin/skills chặn 403 đối với RECRUITER và trả 201 đối với ADMIN")
    void adminCreateSkillShouldEnforceAdminRole() throws Exception {
        mockMvc.perform(post("/api/admin/skills")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Docker\",\"category\":\"TOOL\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));

        SkillResponse created = SkillResponse.builder()
                .id(10L).name("Docker").normalizedName("docker")
                .category(SkillCategory.TOOL).aliases(List.of("Container")).build();
        when(skillService.createSkill(any())).thenReturn(created);

        mockMvc.perform(post("/api/admin/skills")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Docker\",\"category\":\"TOOL\",\"aliases\":[\"Container\"]}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.normalizedName").value("docker"));
    }

    @Test
    @DisplayName("GET /internal/skills yêu cầu X-Internal-Token và trả danh sách chuẩn hóa cho cv-service")
    void internalLookupSkillsShouldRequireToken() throws Exception {
        mockMvc.perform(get("/internal/skills").param("names", "React.js"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("JOB_401_INTERNAL"));

        SkillResponse react = SkillResponse.builder()
                .id(3L).name("ReactJS").normalizedName("reactjs").category(SkillCategory.TECHNICAL).build();
        when(skillService.lookupInternal(null, List.of("React.js"))).thenReturn(List.of(react));

        mockMvc.perform(get("/internal/skills")
                        .param("names", "React.js")
                        .header(SecurityConstants.HEADER_INTERNAL_TOKEN, "test-internal-token-123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data[0].normalizedName").value("reactjs"));
    }
}
