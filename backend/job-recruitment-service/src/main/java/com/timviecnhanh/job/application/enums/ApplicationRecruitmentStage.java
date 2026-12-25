package com.timviecnhanh.job.application.enums;

import java.util.EnumSet;
import java.util.Set;

public enum ApplicationRecruitmentStage {
    APPLIED,
    SCREENING,
    SHORTLISTED,
    INTERVIEWING,
    OFFERED,
    OFFER_ACCEPTED,
    OFFER_DECLINED,
    OFFER_EXPIRED,
    HIRED,
    REJECTED,
    WITHDRAWN;

    public boolean canTransitionTo(ApplicationRecruitmentStage target) {
        return target != null && allowedTransitions().contains(target);
    }

    private Set<ApplicationRecruitmentStage> allowedTransitions() {
        return switch (this) {
            case APPLIED -> EnumSet.of(SCREENING);
            case SCREENING -> EnumSet.of(SHORTLISTED, INTERVIEWING, REJECTED, WITHDRAWN);
            case SHORTLISTED -> EnumSet.of(SCREENING, INTERVIEWING, REJECTED, WITHDRAWN);
            case INTERVIEWING -> EnumSet.of(OFFERED, REJECTED);
            case OFFERED -> EnumSet.of(INTERVIEWING, OFFER_ACCEPTED, OFFER_DECLINED, OFFER_EXPIRED);
            case OFFER_ACCEPTED -> EnumSet.of(HIRED);
            case OFFER_DECLINED, OFFER_EXPIRED, HIRED, REJECTED, WITHDRAWN ->
                    EnumSet.noneOf(ApplicationRecruitmentStage.class);
        };
    }

    public static ApplicationRecruitmentStage fromLegacy(
            ApplicationStatus status, boolean shortlisted) {
        if (status == null) {
            return APPLIED;
        }
        return switch (status) {
            case PENDING -> APPLIED;
            case REVIEWED -> shortlisted ? SHORTLISTED : SCREENING;
            case INTERVIEWING -> INTERVIEWING;
            case OFFERED -> OFFERED;
            case REJECTED -> REJECTED;
            case WITHDRAWN -> WITHDRAWN;
        };
    }
}
