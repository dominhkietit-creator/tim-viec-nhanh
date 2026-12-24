package com.timviecnhanh.job.application.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Yêu cầu ứng tuyển vào một tin tuyển dụng từ Ứng viên (FR-06).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ApplyJobRequest {

    @NotNull(message = "Mã CV ứng tuyển không được để trống")
    @Positive(message = "Mã CV phải là số nguyên dương")
    private Long cvId;

    @Positive(message = "Phiên bản CV phải là số nguyên dương")
    private Integer expectedVersion;

    @Size(max = 5000, message = "Thư giới thiệu tối đa 5000 ký tự")
    private String coverLetter;
}
