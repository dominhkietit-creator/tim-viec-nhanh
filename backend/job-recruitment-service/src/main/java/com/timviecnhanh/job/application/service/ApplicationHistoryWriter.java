package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationHistory;
import com.timviecnhanh.job.application.entity.ApplicationHistoryEntry;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.repository.ApplicationHistoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Service
@RequiredArgsConstructor
public class ApplicationHistoryWriter {
    private final ApplicationHistoryRepository historyRepository;

    public void append(
            Application application,
            String action,
            ApplicationStatus fromStatus,
            ApplicationStatus toStatus,
            ApplicationRecruitmentStage fromStage,
            ApplicationRecruitmentStage toStage,
            String reason,
            Long actorUserId,
            String actorRole,
            String resourceType,
            Long resourceId) {
        ApplicationHistoryEntry legacyEntry = application.appendHistory(
                action, fromStatus, toStatus, reason, actorUserId);
        persist(application, action, fromStatus, toStatus, fromStage, toStage, reason,
                actorUserId, actorRole, resourceType, resourceId, legacyEntry.occurredAt());
    }

    private void persist(
            Application application,
            String action,
            ApplicationStatus fromStatus,
            ApplicationStatus toStatus,
            ApplicationRecruitmentStage fromStage,
            ApplicationRecruitmentStage toStage,
            String reason,
            Long actorUserId,
            String actorRole,
            String resourceType,
            Long resourceId,
            Instant occurredAt) {
        historyRepository.save(new ApplicationHistory(
                application,
                action,
                fromStatus == null ? null : fromStatus.name(),
                toStatus == null ? null : toStatus.name(),
                fromStage == null ? null : fromStage.name(),
                toStage == null ? null : toStage.name(),
                actorUserId,
                actorRole,
                reason,
                resourceType,
                resourceId,
                occurredAt));
    }
}
