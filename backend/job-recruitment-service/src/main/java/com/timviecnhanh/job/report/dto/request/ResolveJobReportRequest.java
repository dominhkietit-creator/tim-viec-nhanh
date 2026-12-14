package com.timviecnhanh.job.report.dto.request;

import com.timviecnhanh.job.report.enums.ReportStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Yêu cầu Admin cập nhật trạng thái xử lý báo cáo tin tuyển dụng.
 * Hỗ trợ tùy chọn {@code hideJob = true} để ẩn tin tuyển dụng vi phạm ngay trong cùng giao dịch.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ResolveJobReportRequest {

    @NotNull(message = "Trạng thái xử lý báo cáo không được để trống")
    private ReportStatus status;

    /**
     * Nếu {@code true}, đồng thời chuyển tin tuyển dụng sang trạng thái {@code HIDDEN} (nếu đang cho phép ẩn).
     */
    private boolean hideJob;
}
