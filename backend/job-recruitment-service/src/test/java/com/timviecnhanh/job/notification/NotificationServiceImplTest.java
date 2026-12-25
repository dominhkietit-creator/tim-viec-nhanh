package com.timviecnhanh.job.notification;

import com.timviecnhanh.job.notification.entity.InAppNotification;
import com.timviecnhanh.job.notification.enums.NotificationType;
import com.timviecnhanh.job.notification.repository.InAppNotificationRepository;
import com.timviecnhanh.job.notification.service.impl.NotificationServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceImplTest {
    @Mock private InAppNotificationRepository repository;
    @InjectMocks private NotificationServiceImpl service;

    @Test void notificationIsScheduledUntilTransactionCommit() {
        TransactionSynchronizationManager.initSynchronization();
        TransactionSynchronizationManager.setActualTransactionActive(true);
        try {
            service.create(42L,NotificationType.APPLICATION_NEW,"Tiêu đề","Nội dung",
                    "APPLICATION",10L,"application:10:applied");

            verify(repository,never()).existsByRecipientUserIdAndEventKey(anyLong(),anyString());
            for(var synchronization:TransactionSynchronizationManager.getSynchronizations())
                synchronization.afterCommit();
            verify(repository,times(1)).existsByRecipientUserIdAndEventKey(42L,"application:10:applied");
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
            TransactionSynchronizationManager.setActualTransactionActive(false);
        }
    }

    @Test void duplicateEventKeyIsNotCreatedTwice() {
        when(repository.existsByRecipientUserIdAndEventKey(42L,"application:10:applied"))
                .thenReturn(true);

        service.create(42L,NotificationType.APPLICATION_NEW,"Tiêu đề","Nội dung",
                "APPLICATION",10L,"application:10:applied");

        verify(repository,never()).saveAndFlush(any(InAppNotification.class));
    }

    @Test void markReadIsIdempotentAndOwnerScoped() {
        InAppNotification notification=InAppNotification.builder()
                .id(7L).recipientUserId(42L).type(NotificationType.INTERVIEW_SCHEDULED)
                .title("Lịch phỏng vấn").message("Có lịch mới").build();
        when(repository.findByIdAndRecipientUserId(7L,42L)).thenReturn(Optional.of(notification));
        when(repository.save(notification)).thenReturn(notification);

        var first=service.markRead(42L,7L);
        var second=service.markRead(42L,7L);

        assertThat(first.readAt()).isNotNull();
        assertThat(second.readAt()).isNotNull();
        verify(repository,times(1)).save(notification);
    }

    @Test void afterCommitPersistsInsideRequiresNewTransaction() {
        PlatformTransactionManager txManager = mock(PlatformTransactionManager.class);
        TransactionStatus txStatus = mock(TransactionStatus.class);
        @SuppressWarnings("unchecked")
        ObjectProvider<PlatformTransactionManager> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(txManager);
        when(txManager.getTransaction(any(TransactionDefinition.class))).thenReturn(txStatus);

        NotificationServiceImpl txService = new NotificationServiceImpl(repository, provider);
        TransactionSynchronizationManager.initSynchronization();
        TransactionSynchronizationManager.setActualTransactionActive(true);
        try {
            txService.create(42L, NotificationType.APPLICATION_WITHDRAWN, "Rút hồ sơ", "Nội dung",
                    "APPLICATION", 99L, "application:99:withdrawn");
            for (var synchronization : TransactionSynchronizationManager.getSynchronizations()) {
                synchronization.afterCommit();
            }
            ArgumentCaptor<TransactionDefinition> defCaptor = ArgumentCaptor.forClass(TransactionDefinition.class);
            verify(txManager, times(1)).getTransaction(defCaptor.capture());
            assertThat(defCaptor.getValue().getPropagationBehavior())
                    .isEqualTo(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            verify(txManager, times(1)).commit(txStatus);
            verify(repository, times(1)).saveAndFlush(any(InAppNotification.class));
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
            TransactionSynchronizationManager.setActualTransactionActive(false);
        }
    }
}
