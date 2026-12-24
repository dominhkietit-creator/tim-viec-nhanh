package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationHistoryEntry;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.application.enums.OfferStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import com.fasterxml.jackson.annotation.JsonInclude;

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
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private String candidateName;
    private Long cvId;
    private String cvTitle;
    private Integer cvVersion;
    private Instant snapshotAt;
    private String source;
    private String coverLetter;
    private ApplicationStatus status;
    @JsonInclude(JsonInclude.Include.NON_NULL)
    private ApplicationRecruitmentStage recruitmentStage;
    private Boolean shortlisted;
    private Integer rating;
    private String internalNotes;
    private Integer aiMatchScore;
    private List<ApplicationHistoryEntry> statusHistory;
    private Instant appliedAt;
    private Instant updatedAt;
    private String publicStatus;
    private String publicStatusLabel;
    private Instant publicStatusUpdatedAt;
    private String publicOfferStatus;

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

    public static ApplicationResponse from(Application application, List<ApplicationOffer> offers) {
        ApplicationResponse response = from(application);
        response.publicOfferStatus = publicOfferStatus(offers);
        response.publicStatus = publicStatus(application, offers);
        response.publicStatusLabel = publicStatusLabel(response.publicStatus);
        response.publicStatusUpdatedAt = publicStatusUpdatedAt(application, offers);
        return response;
    }

    private static String publicStatus(Application application, List<ApplicationOffer> offers) {
        if (application.getStatus() == ApplicationStatus.WITHDRAWN
                || application.getRecruitmentStage() == ApplicationRecruitmentStage.WITHDRAWN) {
            return "WITHDRAWN";
        }
        if (application.getStatus() == ApplicationStatus.REJECTED
                || application.getRecruitmentStage() == ApplicationRecruitmentStage.REJECTED) {
            return "REJECTED";
        }
        ApplicationRecruitmentStage stage = application.getRecruitmentStage();
        if (stage == null) {
            stage = ApplicationRecruitmentStage.fromLegacy(
                    application.getStatus(), Boolean.TRUE.equals(application.getShortlisted()));
        }
        if (stage == ApplicationRecruitmentStage.HIRED) {
            return "HIRED";
        }
        if (stage == ApplicationRecruitmentStage.OFFER_ACCEPTED) {
            return "OFFER_ACCEPTED";
        }
        if (stage == ApplicationRecruitmentStage.OFFERED) {
            return "OFFERED";
        }
        if (stage == ApplicationRecruitmentStage.INTERVIEWING) {
            return "INTERVIEWING";
        }
        if (stage == ApplicationRecruitmentStage.SCREENING
                || stage == ApplicationRecruitmentStage.SHORTLISTED) {
            return "SCREENING";
        }
        if (offers != null && offers.stream().anyMatch(offer ->
                offer.getStatus() == OfferStatus.SENT
                        || offer.getStatus() == OfferStatus.ACCEPTED)) {
            return offers.stream().anyMatch(offer -> offer.getStatus() == OfferStatus.ACCEPTED)
                    ? "OFFER_ACCEPTED" : "OFFERED";
        }
        return "APPLIED";
    }

    private static String publicOfferStatus(List<ApplicationOffer> offers) {
        if (offers == null || offers.isEmpty()) {
            return "NONE";
        }
        for (ApplicationOffer offer : offers) {
            if (offer.getStatus() == OfferStatus.ACCEPTED) {
                return "ACCEPTED";
            }
            if (offer.getStatus() == OfferStatus.SENT
                    || offer.getStatus() == OfferStatus.SENDING) {
                return "SENT";
            }
            if (offer.getStatus() == OfferStatus.WITHDRAWN) {
                return "WITHDRAWN";
            }
            if (offer.getStatus() == OfferStatus.DECLINED) {
                return "DECLINED";
            }
            if (offer.getStatus() == OfferStatus.EXPIRED) {
                return "EXPIRED";
            }
        }
        return "NONE";
    }

    private static Instant publicStatusUpdatedAt(Application application, List<ApplicationOffer> offers) {
        if (offers == null) {
            return application.getUpdatedAt();
        }
        Instant latest = application.getUpdatedAt();
        for (ApplicationOffer offer : offers) {
            latest = later(latest, offer.getHireConfirmedAt());
            latest = later(latest, offer.getResponseAt());
            latest = later(latest, offer.getSentAt());
            latest = later(latest, offer.getWithdrawnAt());
            latest = later(latest, offer.getUpdatedAt());
        }
        return latest;
    }

    private static Instant later(Instant current, Instant candidate) {
        if (candidate == null) return current;
        return current == null || candidate.isAfter(current) ? candidate : current;
    }

    private static String publicStatusLabel(String status) {
        return switch (status) {
            case "APPLIED" -> "Đã nộp hồ sơ";
            case "SCREENING" -> "Đang xem xét hồ sơ";
            case "INTERVIEWING" -> "Đang trong vòng phỏng vấn";
            case "OFFERED" -> "Đã gửi thư mời nhận việc";
            case "OFFER_ACCEPTED" -> "Đã chấp nhận thư mời";
            case "HIRED" -> "Đã xác nhận tuyển dụng";
            case "REJECTED" -> "Hồ sơ chưa phù hợp";
            case "WITHDRAWN" -> "Đã rút hồ sơ";
            default -> "Đã nộp hồ sơ";
        };
    }

    public static ApplicationResponse forRecruiter(Application application) {
        ApplicationResponse response = from(application);
        response.shortlisted = Boolean.TRUE.equals(application.getShortlisted());
        response.recruitmentStage = application.getRecruitmentStage() == null
                ? ApplicationRecruitmentStage.fromLegacy(
                        application.getStatus(), Boolean.TRUE.equals(application.getShortlisted()))
                : application.getRecruitmentStage();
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
