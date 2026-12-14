package com.timviecnhanh.job.report.dto.request;

import com.timviecnhanh.job.report.enums.ReportReasonCode;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Yêu cầu gửi báo cáo tin tuyển dụng đáng ngờ từ ứng viên (FR-05).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateJobReportRequest {

    @NotNull(message = "Lý do báo cáo không được để trống")
    private ReportReasonCode reasonCode;

    @Size(max = 2000, message = "Mô tả chi tiết tối đa 2000 ký tự")
    private String details;
}
