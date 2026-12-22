package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Dữ liệu phản hồi chi tiết một đơn ứng tuyển.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApplicationResponse {

    private Long id;
    private Long jobId;
    private String jobTitle;
    private String jobSlug;
    private Long companyId;
    private String companyName;
    private Long candidateId;
    private Long cvId;
    private String coverLetter;
    private ApplicationStatus status;
    private Instant appliedAt;
    private Instant updatedAt;

    public static ApplicationResponse from(Application application) {
        return ApplicationResponse.builder()
                .id(application.getId())
                .jobId(application.getJob().getId())
                .jobTitle(application.getJob().getTitle())
                .jobSlug(application.getJob().getSlug())
                .companyId(application.getJob().getCompany().getId())
                .companyName(application.getJob().getCompany().getName())
                .candidateId(application.getCandidateId())
                .cvId(application.getCvId())
                .coverLetter(application.getCoverLetter())
                .status(application.getStatus())
                .appliedAt(application.getAppliedAt())
                .updatedAt(application.getUpdatedAt())
                .build();
    }

    public static ApplicationResponse forRecruiter(Application application) {
        ApplicationResponse response = from(application);
        if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
            response.cvId = null;
            response.coverLetter = null;
        }
        return response;
    }
}
