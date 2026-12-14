package com.timviecnhanh.job.application.dto.request;

import com.timviecnhanh.job.application.enums.ApplicationStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Yêu cầu Nhà tuyển dụng cập nhật trạng thái xử lý đơn ứng tuyển (FR-06 / Mục 4.3).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UpdateApplicationStatusRequest {

    @NotNull(message = "Trạng thái đơn ứng tuyển không được để trống")
    private ApplicationStatus status;
}
