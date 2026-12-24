package com.timviecnhanh.job.application.dto.response;

import com.timviecnhanh.job.application.entity.ApplicationHistory;

import java.time.Instant;

public record CandidateApplicationHistoryResponse(
        Long id,
        String fromStatus,
        String toStatus,
        Instant occurredAt,
        String publicStatus,
        String publicStatusLabel,
        String action
) {
    public static CandidateApplicationHistoryResponse from(ApplicationHistory history) {
        String publicStatus = publicStatus(history);
        return new CandidateApplicationHistoryResponse(
                history.getId(),
                history.getFromStatus(),
                history.getToStatus(),
                history.getOccurredAt(),
                publicStatus,
                publicStatusLabel(publicStatus),
                publicAction(history.getAction()));
    }

    private static String publicStatus(ApplicationHistory history) {
        return switch (history.getAction()) {
            case "APPLIED" -> "APPLIED";
            case "OFFER_SENT" -> "OFFERED";
            case "OFFER_WITHDRAWN" -> "INTERVIEWING";
            case "OFFER_ACCEPTANCE_RECORDED" -> "OFFER_ACCEPTED";
            case "HIRED_CONFIRMED" -> "HIRED";
            case "WITHDRAWN" -> "WITHDRAWN";
            case "STATUS_CHANGED", "BULK_UPDATED", "STAGE_CHANGED" -> mapStatus(history.getToStatus());
            default -> mapStatus(history.getToStatus());
        };
    }

    private static String mapStatus(String status) {
        if ("PENDING".equals(status)) return "APPLIED";
        if ("REVIEWED".equals(status) || "SCREENING".equals(status) || "SHORTLISTED".equals(status)) return "SCREENING";
        if ("INTERVIEWING".equals(status)) return "INTERVIEWING";
        if ("OFFERED".equals(status) || "OFFER_ACCEPTED".equals(status)) return "OFFERED";
        if ("OFFER_ACCEPTED".equals(status)) return "OFFER_ACCEPTED";
        if ("HIRED".equals(status)) return "HIRED";
        if ("REJECTED".equals(status)) return "REJECTED";
        if ("WITHDRAWN".equals(status)) return "WITHDRAWN";
        return null;
    }

    private static String publicStatusLabel(String status) {
        if (status == null) return null;
        return switch (status) {
            case "APPLIED" -> "Đã nộp hồ sơ";
            case "SCREENING" -> "Đang xem xét hồ sơ";
            case "INTERVIEWING" -> "Đang trong vòng phỏng vấn";
            case "OFFERED" -> "Đã gửi thư mời nhận việc";
            case "OFFER_ACCEPTED" -> "Đã chấp nhận thư mời";
            case "HIRED" -> "Đã xác nhận tuyển dụng";
            case "REJECTED" -> "Hồ sơ chưa phù hợp";
            case "WITHDRAWN" -> "Đã rút hồ sơ";
            default -> null;
        };
    }

    private static String publicAction(String action) {
        return "OFFER_WITHDRAWN".equals(action) ? null : action;
    }
}
