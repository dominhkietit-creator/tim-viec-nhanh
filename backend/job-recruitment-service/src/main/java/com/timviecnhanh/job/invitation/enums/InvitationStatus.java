package com.timviecnhanh.job.invitation.enums;

import java.util.EnumSet;
import java.util.Set;

/**
 * Vòng đời lời mời ứng tuyển theo Sơ đồ trạng thái Mục 4.3 (Bảng job_invitations.status).
 * Trạng thái {@code ACCEPTED} là điều kiện DUY NHẤT mở khóa SĐT/Email ứng viên cho nhà tuyển dụng (FR-06 / UC-04).
 */
public enum InvitationStatus {
    SENT,
    ACCEPTED,
    DECLINED,
    EXPIRED,
    CANCELLED;

    public boolean canTransitionTo(InvitationStatus target) {
        if (target == null) {
            return false;
        }
        return allowedTransitions().contains(target);
    }

    private Set<InvitationStatus> allowedTransitions() {
        return switch (this) {
            case SENT -> EnumSet.of(ACCEPTED, DECLINED, EXPIRED, CANCELLED);
            case ACCEPTED, DECLINED, EXPIRED, CANCELLED -> EnumSet.noneOf(InvitationStatus.class);
        };
    }
}
