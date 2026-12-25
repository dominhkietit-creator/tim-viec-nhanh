package com.timviecnhanh.job.notification.service.impl;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.notification.dto.NotificationResponse;
import com.timviecnhanh.job.notification.entity.InAppNotification;
import com.timviecnhanh.job.notification.enums.NotificationType;
import com.timviecnhanh.job.notification.repository.InAppNotificationRepository;
import com.timviecnhanh.job.notification.service.NotificationService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;

@Slf4j
@Service
public class NotificationServiceImpl implements NotificationService {
    private final InAppNotificationRepository repository;
    private final TransactionTemplate requiresNewTx;

    @Autowired
    public NotificationServiceImpl(InAppNotificationRepository repository,
                                   ObjectProvider<PlatformTransactionManager> txManagerProvider) {
        this.repository = repository;
        PlatformTransactionManager txManager = txManagerProvider != null ? txManagerProvider.getIfAvailable() : null;
        if (txManager != null) {
            TransactionTemplate tpl = new TransactionTemplate(txManager);
            tpl.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            this.requiresNewTx = tpl;
        } else {
            this.requiresNewTx = null;
        }
    }

    @Override
    @Transactional(readOnly=true)
    public PageResponse<NotificationResponse> list(
            Long recipientUserId,Boolean read,NotificationType type,int page,int size) {
        var result=repository.findForRecipient(recipientUserId,read,type,
                PageRequest.of(PageResponse.sanitizePage(page),PageResponse.sanitizeSize(size),
                        Sort.by(Sort.Direction.DESC,"createdAt").and(Sort.by(Sort.Direction.DESC,"id"))));
        return PageResponse.from(result.map(NotificationResponse::from));
    }

    @Override
    @Transactional(readOnly=true)
    public long unreadCount(Long recipientUserId) {
        return repository.countByRecipientUserIdAndReadAtIsNull(recipientUserId);
    }

    @Override
    @Transactional
    public NotificationResponse markRead(Long recipientUserId,Long notificationId) {
        var notification=repository.findByIdAndRecipientUserId(notificationId,recipientUserId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                        "Không tìm thấy thông báo"));
        if(notification.getReadAt()==null) {
            notification.setReadAt(Instant.now());
            notification=repository.save(notification);
        }
        return NotificationResponse.from(notification);
    }

    @Override
    @Transactional
    public int markAllRead(Long recipientUserId) {
        return repository.markAllRead(recipientUserId,Instant.now());
    }

    @Override
    @Transactional
    public void create(Long recipientUserId,NotificationType type,String title,String message,
                       String resourceType,Long resourceId,String eventKey) {
        if(recipientUserId==null || eventKey==null) return;
        if(TransactionSynchronizationManager.isSynchronizationActive()
                && TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    persistAfterCommit(recipientUserId,type,title,message,resourceType,resourceId,eventKey);
                }
            });
            return;
        }
        persist(recipientUserId,type,title,message,resourceType,resourceId,eventKey);
    }

    private void persistAfterCommit(Long recipientUserId,NotificationType type,String title,String message,
                                    String resourceType,Long resourceId,String eventKey) {
        try {
            if(requiresNewTx != null) {
                requiresNewTx.executeWithoutResult(status ->
                        persist(recipientUserId,type,title,message,resourceType,resourceId,eventKey));
            } else {
                persist(recipientUserId,type,title,message,resourceType,resourceId,eventKey);
            }
        } catch(RuntimeException ex) {
            log.warn("Không thể lưu thông báo in-app sau commit (recipientUserId={}, eventKey={}): {}",
                    recipientUserId,eventKey,ex.getMessage());
        }
    }

    private void persist(Long recipientUserId,NotificationType type,String title,String message,
                         String resourceType,Long resourceId,String eventKey) {
        if(repository.existsByRecipientUserIdAndEventKey(recipientUserId,eventKey)) return;
        try {
            repository.saveAndFlush(InAppNotification.builder()
                    .recipientUserId(recipientUserId).type(type).title(title).message(message)
                    .resourceType(resourceType).resourceId(resourceId).eventKey(eventKey).build());
        } catch(DataIntegrityViolationException ignored) {
            // Concurrent retry; the event_key unique constraint makes creation idempotent.
        }
    }
}
