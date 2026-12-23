package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationHistoryEntry;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.Collections;
import java.util.List;

/**
 * Dữ liệu phản hồi chi tiết một đơn ứng tuyển.
 * Lưu ý bảo mật: {@link #from(Application)} dành cho ứng viên nên không trả dữ liệu nội bộ ATS.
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
    private Boolean shortlisted;
    private Integer rating;
    private String internalNotes;
    private Integer aiMatchScore;
    private List<ApplicationHistoryEntry> statusHistory;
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
        response.shortlisted = Boolean.TRUE.equals(application.getShortlisted());
        response.rating = application.getRating();
        response.internalNotes = application.getInternalNotes();
        response.aiMatchScore = application.getAiMatchScore();
        response.statusHistory = application.getStatusHistory() == null
                ? Collections.emptyList()
                : List.copyOf(application.getStatusHistory());
        if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
            response.cvId = null;
            response.coverLetter = null;
        }
        return response;
    }
}
