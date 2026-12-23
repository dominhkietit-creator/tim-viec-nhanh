package com.timviecnhanh.job.company.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record VerificationActionRequest(
        @NotBlank(message = "Lý do không được để trống")
        @Size(max = 1000, message = "Lý do tối đa 1000 ký tự")
        String reason,

        @Size(max = 2000, message = "Ghi chú tối đa 2000 ký tự")
        String note
) {
}
