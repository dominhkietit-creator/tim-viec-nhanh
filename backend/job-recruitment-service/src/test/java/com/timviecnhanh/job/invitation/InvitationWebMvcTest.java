package com.timviecnhanh.job.invitation;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.job.config.SecurityConfig;
import com.timviecnhanh.job.invitation.controller.CandidateInvitationController;
import com.timviecnhanh.job.invitation.controller.RecruiterInvitationController;
import com.timviecnhanh.job.invitation.dto.response.InvitationResponse;
import com.timviecnhanh.job.invitation.enums.InvitationStatus;
import com.timviecnhanh.job.invitation.service.JobInvitationService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc phân quyền cho API lời mời ứng tuyển và mở khóa liên hệ (Bước B12).
 */
@WebMvcTest(controllers = {RecruiterInvitationController.class, CandidateInvitationController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class InvitationWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JobInvitationService invitationService;

    @Test
    void sendInvitation_enforcesRecruiterRole() throws Exception {
        when(invitationService.sendInvitation(eq(20L), any(), any())).thenReturn(
                InvitationResponse.builder()
                        .id(1L)
                        .jobId(100L)
                        .candidateId(1001L)
                        .status(InvitationStatus.SENT)
                        .createdAt(Instant.now())
                        .build());

        mockMvc.perform(post("/api/invitations")
                        .header("X-User-Id", "20")
                        .header("X-User-Role", "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"jobId":100,"candidateId":1001,"message":"Mời ứng tuyển"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("SENT"));

        mockMvc.perform(post("/api/invitations")
                        .header("X-User-Id", "1001")
                        .header("X-User-Role", "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"jobId":100,"candidateId":1001}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));
    }

    @Test
    void respondInvitation_enforcesCandidateRole() throws Exception {
        when(invitationService.respondToInvitation(eq(1L), eq(1001L), any())).thenReturn(
                InvitationResponse.builder()
                        .id(1L)
                        .status(InvitationStatus.ACCEPTED)
                        .contactSharedAt(Instant.now())
                        .build());

        mockMvc.perform(patch("/api/invitations/1/respond")
                        .header("X-User-Id", "1001")
                        .header("X-User-Role", "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"ACCEPTED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("ACCEPTED"));

        mockMvc.perform(patch("/api/invitations/1/respond")
                        .header("X-User-Id", "20")
                        .header("X-User-Role", "RECRUITER")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"ACCEPTED"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("JOB_403"));
    }

    @Test
    void getUnlockedContact_asRecruiter_returns200() throws Exception {
        when(invitationService.getUnlockedCandidateContact(1L, 20L)).thenReturn(
                CandidateContactDTO.builder()
                        .candidateId(1001L)
                        .fullName("Nguyễn Văn A")
                        .email("a@hitc.edu.vn")
                        .phone("0901234567")
                        .build());

        mockMvc.perform(get("/api/invitations/1/contact")
                        .header("X-User-Id", "20")
                        .header("X-User-Role", "RECRUITER"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value("a@hitc.edu.vn"));
    }
}
