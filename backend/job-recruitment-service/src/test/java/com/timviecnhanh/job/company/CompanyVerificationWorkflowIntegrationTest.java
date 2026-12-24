package com.timviecnhanh.job.company;

import com.timviecnhanh.job.common.security.SecurityConstants;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.CompanyAssetKind;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyAssetRepository;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.annotation.Rollback;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
@Rollback
class CompanyVerificationWorkflowIntegrationTest {
    private static final long OWNER_ID = 870001L;
    private static final long OTHER_OWNER_ID = 870002L;
    private static final long ADMIN_ID = 870003L;
    private static final String ADMIN_NOTE = "private admin note - must not reach recruiter";

    @Autowired private MockMvc mockMvc;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private CompanyAssetRepository assetRepository;

    private Company company;

    @BeforeEach
    void setUp() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        company = companyRepository.saveAndFlush(Company.builder()
                .ownerUserId(OWNER_ID)
                .name("Verification test " + suffix)
                .taxCode("T-" + suffix)
                .address("Test address")
                .verificationStatus(VerificationStatus.UNVERIFIED)
                .build());
        companyRepository.saveAndFlush(Company.builder()
                .ownerUserId(OTHER_OWNER_ID)
                .name("Other verification fixture " + suffix)
                .taxCode("O-" + suffix)
                .address("Other test address")
                .verificationStatus(VerificationStatus.UNVERIFIED)
                .build());
    }

    @Test
    void verificationLifecycleKeepsAdminNotesPrivateAndDocumentsCompanyScoped() throws Exception {
        MockMultipartFile pdf = new MockMultipartFile("file", "business-proof.pdf",
                MediaType.APPLICATION_PDF_VALUE,
                "%PDF-1.7\nisolated verification fixture".getBytes(StandardCharsets.US_ASCII));
        mockMvc.perform(as(multipart("/api/companies/me/assets").file(pdf)
                        .param("kind", CompanyAssetKind.VERIFICATION_DOCUMENT.name()), OWNER_ID, "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.kind").value("VERIFICATION_DOCUMENT"));
        Long assetId = assetRepository.findAllByCompanyIdAndKindOrderByCreatedAtDesc(
                company.getId(), CompanyAssetKind.VERIFICATION_DOCUMENT).get(0).getId();

        mockMvc.perform(as(post("/api/companies/me/verification"), OWNER_ID, "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("PENDING"));

        mockMvc.perform(as(post("/api/admin/companies/{id}/request-documents", company.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Bổ sung giấy phép.\",\"note\":\"" + ADMIN_NOTE + "\"}"),
                        ADMIN_ID, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("NEEDS_ADDITIONAL_DOCUMENTS"));

        String recruiterHistory = mockMvc.perform(as(get("/api/companies/me/verification-history"),
                        OWNER_ID, "RECRUITER"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(recruiterHistory).doesNotContain(ADMIN_NOTE);

        mockMvc.perform(as(post("/api/companies/me/verification/resubmit"), OWNER_ID, "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("PENDING"));
        mockMvc.perform(as(post("/api/admin/companies/{id}/approve", company.getId()), ADMIN_ID, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("VERIFIED"));
        mockMvc.perform(as(post("/api/admin/companies/{id}/revoke", company.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Xác minh lại hồ sơ.\",\"note\":\"" + ADMIN_NOTE + "\"}"),
                        ADMIN_ID, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("REJECTED"));
        mockMvc.perform(as(post("/api/companies/me/verification/resubmit"), OWNER_ID, "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("PENDING"));
        mockMvc.perform(as(post("/api/admin/companies/{id}/reject", company.getId())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Thiếu giấy phép hợp lệ.\"}"),
                        ADMIN_ID, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.verificationStatus").value("REJECTED"));

        String adminHistory = mockMvc.perform(as(
                        get("/api/admin/companies/{id}/verification-history", company.getId()),
                        ADMIN_ID, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content.length()").value(7))
                .andReturn().getResponse().getContentAsString();
        assertThat(adminHistory).contains(ADMIN_NOTE);
        assertThat(adminHistory).contains("\"action\":\"REJECTED\"");
        recruiterHistory = mockMvc.perform(as(get("/api/companies/me/verification-history"),
                        OWNER_ID, "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content.length()").value(7))
                .andReturn().getResponse().getContentAsString();
        assertThat(recruiterHistory).doesNotContain(ADMIN_NOTE);
        assertThat(recruiterHistory).contains("\"action\":\"REJECTED\"");

        mockMvc.perform(as(get("/api/companies/me/assets/{assetId}/content", assetId),
                        OWNER_ID, "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF));
        mockMvc.perform(as(get("/api/companies/me/assets/{assetId}/content", assetId),
                        OTHER_OWNER_ID, "RECRUITER"))
                .andExpect(status().isNotFound());
        mockMvc.perform(as(get("/api/admin/companies/{companyId}/assets/{assetId}/content",
                        company.getId(), assetId), ADMIN_ID, "ADMIN"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.APPLICATION_PDF));
        mockMvc.perform(as(get("/api/companies/me/assets/{assetId}/content", assetId),
                        870004L, "CANDIDATE"))
                .andExpect(status().isForbidden());
    }

    private MockHttpServletRequestBuilder as(
            MockHttpServletRequestBuilder request, long userId, String role) {
        return request.header(SecurityConstants.HEADER_USER_ID, Long.toString(userId))
                .header(SecurityConstants.HEADER_USER_ROLE, role);
    }
}
