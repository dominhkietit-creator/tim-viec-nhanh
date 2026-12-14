package com.timviecnhanh.job.invitation.dto.request;

import com.timviecnhanh.job.invitation.enums.InvitationStatus;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Yêu cầu Ứng viên phản hồi lời mời kết nối ({@code ACCEPTED} hoặc {@code DECLINED} — UC-04).
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RespondInvitationRequest {

    @NotNull(message = "Trạng thái phản hồi không được để trống")
    private InvitationStatus status;
}
