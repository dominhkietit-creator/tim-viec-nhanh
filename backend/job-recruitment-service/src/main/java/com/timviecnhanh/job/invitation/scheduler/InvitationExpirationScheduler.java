package com.timviecnhanh.job.invitation.scheduler;

import com.timviecnhanh.job.invitation.service.JobInvitationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Tác vụ định kỳ tự động chuyển các lời mời ở trạng thái {@code SENT} quá hạn phản hồi
 * (mặc định 14 ngày) sang {@code EXPIRED} theo UC-04 A4.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class InvitationExpirationScheduler {

    private final JobInvitationService jobInvitationService;

    @Scheduled(cron = "${app.invitation.expiration-cron:0 0 * * * *}", zone = "UTC")
    public void runExpirationSweep() {
        int expiredCount = jobInvitationService.expireOverdueInvitations();
        log.debug("Hoàn tất quét hết hạn lời mời tuyển dụng: {} bản ghi cập nhật", expiredCount);
    }
}
