package com.timviecnhanh.job.report.enums;

/**
 * Trạng thái xử lý báo cáo tin tuyển dụng của Admin (Bảng {@code job_reports.status}).
 * <p>
 * Quy tắc chuyển trạng thái:
 * <ul>
 *     <li>{@code OPEN -> REVIEWED | RESOLVED | DISMISSED}</li>
 *     <li>{@code REVIEWED -> RESOLVED | DISMISSED}</li>
 *     <li>{@code RESOLVED}, {@code DISMISSED}: trạng thái kết thúc, không thể chuyển tiếp.</li>
 * </ul>
 */
public enum ReportStatus {
    OPEN,
    REVIEWED,
    RESOLVED,
    DISMISSED;

    /**
     * Kiểm tra tính hợp lệ khi Admin chuyển trạng thái xử lý báo cáo.
     */
    public boolean canTransitionTo(ReportStatus target) {
        if (target == null || target == this) {
            return false;
        }
        return switch (this) {
            case OPEN -> target == REVIEWED || target == RESOLVED || target == DISMISSED;
            case REVIEWED -> target == RESOLVED || target == DISMISSED;
            case RESOLVED, DISMISSED -> false;
        };
    }
}
