package com.timviecnhanh.job.invitation.dto.response;

import com.timviecnhanh.job.invitation.entity.JobInvitation;
import com.timviecnhanh.job.invitation.enums.InvitationStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Dữ liệu phản hồi chi tiết một lời mời ứng tuyển.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InvitationResponse {

    private Long id;
    private Long jobId;
    private String jobTitle;
    private String jobSlug;
    private Long companyId;
    private String companyName;
    private Long recruiterId;
    private Long candidateId;
    private String message;
    private InvitationStatus status;
    private Instant contactSharedAt;
    private Instant createdAt;
    private Instant updatedAt;

    public static InvitationResponse from(JobInvitation invitation) {
        return InvitationResponse.builder()
                .id(invitation.getId())
                .jobId(invitation.getJob().getId())
                .jobTitle(invitation.getJob().getTitle())
                .jobSlug(invitation.getJob().getSlug())
                .companyId(invitation.getJob().getCompany().getId())
                .companyName(invitation.getJob().getCompany().getName())
                .recruiterId(invitation.getRecruiterId())
                .candidateId(invitation.getCandidateId())
                .message(invitation.getMessage())
                .status(invitation.getStatus())
                .contactSharedAt(invitation.getContactSharedAt())
                .createdAt(invitation.getCreatedAt())
                .updatedAt(invitation.getUpdatedAt())
                .build();
    }
}
