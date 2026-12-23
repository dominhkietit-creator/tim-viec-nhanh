package com.timviecnhanh.job.job.enums;

import java.util.EnumSet;
import java.util.Set;

/**
 * Vòng đời tin tuyển dụng theo Sơ đồ trạng thái Mục 4.3 (Bảng jobs.status).
 * <ul>
 *     <li>{@code DRAFT -> PENDING_REVIEW} (NTD gửi duyệt)</li>
 *     <li>{@code PENDING_REVIEW -> PUBLISHED | HIDDEN} (Admin duyệt hoặc từ chối)</li>
 *     <li>{@code PUBLISHED -> CLOSED | HIDDEN} (NTD đóng tin/hết hạn hoặc Admin ẩn do vi phạm)</li>
 * </ul>
 * Chỉ tin ở trạng thái {@code PUBLISHED} mới tham gia tìm kiếm công khai và AI Matching.
 */
public enum JobStatus {
    DRAFT,
    PENDING_REVIEW,
    PUBLISHED,
    CLOSED,
    HIDDEN;

    public boolean canTransitionTo(JobStatus target) {
        if (target == null) {
            return false;
        }
        return allowedTransitions().contains(target);
    }

    private Set<JobStatus> allowedTransitions() {
        return switch (this) {
            case DRAFT -> EnumSet.of(PENDING_REVIEW);
            case PENDING_REVIEW -> EnumSet.of(PUBLISHED, HIDDEN);
            case PUBLISHED -> EnumSet.of(CLOSED, HIDDEN, PENDING_REVIEW);
            case CLOSED, HIDDEN -> EnumSet.of(PENDING_REVIEW);
        };
    }
}
