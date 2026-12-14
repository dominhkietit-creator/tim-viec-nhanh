package com.timviecnhanh.job.application.enums;

import java.util.EnumSet;
import java.util.Set;

/**
 * Vòng đời đơn ứng tuyển theo Sơ đồ trạng thái Mục 4.3 (Bảng applications.status).
 * <ul>
 *     <li>{@code PENDING -> REVIEWED | WITHDRAWN}</li>
 *     <li>{@code REVIEWED -> INTERVIEWING | REJECTED | WITHDRAWN}</li>
 *     <li>{@code INTERVIEWING -> OFFERED | REJECTED}</li>
 * </ul>
 * Ứng viên chỉ được rút đơn ({@code WITHDRAWN}) khi trạng thái còn là {@code PENDING} hoặc {@code REVIEWED}.
 */
public enum ApplicationStatus {
    PENDING,
    REVIEWED,
    INTERVIEWING,
    OFFERED,
    REJECTED,
    WITHDRAWN;

    public boolean canTransitionTo(ApplicationStatus target) {
        if (target == null) {
            return false;
        }
        return allowedTransitions().contains(target);
    }

    public boolean isWithdrawableByCandidate() {
        return this == PENDING || this == REVIEWED;
    }

    private Set<ApplicationStatus> allowedTransitions() {
        return switch (this) {
            case PENDING -> EnumSet.of(REVIEWED, WITHDRAWN);
            case REVIEWED -> EnumSet.of(INTERVIEWING, REJECTED, WITHDRAWN);
            case INTERVIEWING -> EnumSet.of(OFFERED, REJECTED);
            case OFFERED, REJECTED, WITHDRAWN -> EnumSet.noneOf(ApplicationStatus.class);
        };
    }
}
