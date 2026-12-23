package com.timviecnhanh.job.company;

import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.common.security.SecurityConstants;
import com.timviecnhanh.job.config.SecurityConfig;
import com.timviecnhanh.job.company.controller.AdminCompanyController;
import com.timviecnhanh.job.company.controller.CompanyController;
import com.timviecnhanh.job.company.dto.response.CompanyResponse;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.service.CompanyService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc cho CompanyController (RECRUITER) và AdminCompanyController (ADMIN).
 */
@WebMvcTest(controllers = {CompanyController.class, AdminCompanyController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class CompanyControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CompanyService companyService;

    @Test
    @DisplayName("POST /api/companies chặn 403 đối với CANDIDATE và tạo thành công 201 với RECRUITER")
    void createCompanyShouldEnforceRecruiterRole() throws Exception {
        String payload = """
                {
                  "name": "Công ty TNHH Phần mềm ABC",
                  "taxCode": "0312345678",
                  "website": "https://abc.vn",
                  "address": "TP.HCM"
                }
                """;

        mockMvc.perform(post("/api/companies")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));

        when(companyService.createMyCompany(eq(2005L), any()))
                .thenReturn(CompanyResponse.builder()
                        .id(101L).name("Công ty TNHH Phần mềm ABC")
                        .verificationStatus(VerificationStatus.UNVERIFIED).build());

        mockMvc.perform(post("/api/companies")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.id").value(101));
    }

    @Test
    @DisplayName("POST /api/companies trả 400 khi website không hợp lệ hoặc mã số thuế sai định dạng")
    void createCompanyWithInvalidFormatShouldReturn400() throws Exception {
        mockMvc.perform(post("/api/companies")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"ABC\",\"taxCode\":\"abc\",\"website\":\"not-a-url\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("JOB_400_VALIDATION"))
                .andExpect(jsonPath("$.data.taxCode").exists())
                .andExpect(jsonPath("$.data.website").exists());
    }

    @Test
    @DisplayName("PATCH /api/admin/companies/{id}/verification chặn RECRUITER (403) và cho phép ADMIN (200)")
    void adminVerifyCompanyShouldEnforceAdminRole() throws Exception {
        mockMvc.perform(patch("/api/admin/companies/101/verification")
                        .header(SecurityConstants.HEADER_USER_ID, "2005")
                        .header(SecurityConstants.HEADER_USER_ROLE, "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"VERIFIED\"}"))
                .andExpect(status().isForbidden());

        when(companyService.verifyCompany(eq(101L), eq(1L), any()))
                .thenReturn(CompanyResponse.builder()
                        .id(101L).verificationStatus(VerificationStatus.VERIFIED).build());

        mockMvc.perform(patch("/api/admin/companies/101/verification")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"VERIFIED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("VERIFIED"));
    }
}
