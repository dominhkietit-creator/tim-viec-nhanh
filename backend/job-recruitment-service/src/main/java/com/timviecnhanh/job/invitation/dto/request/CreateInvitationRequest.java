package com.timviecnhanh.job.invitation.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Yêu cầu Nhà tuyển dụng gửi lời mời kết nối tới một ứng viên ẩn danh (UC-04).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CreateInvitationRequest {

    @NotNull(message = "Mã tin tuyển dụng không được để trống")
    @Positive(message = "Mã tin tuyển dụng phải là số nguyên dương")
    private Long jobId;

    @NotNull(message = "Mã ứng viên không được để trống")
    @Positive(message = "Mã ứng viên phải là số nguyên dương")
    private Long candidateId;

    @Size(max = 2000, message = "Lời nhắn mời ứng tuyển tối đa 2000 ký tự")
    private String message;
}
