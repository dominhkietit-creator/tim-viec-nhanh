package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class OfferMailDeliveryServiceTest {
    @Test
    void refusesToSendOutsideMailpit() {
        JavaMailSender sender = mock(JavaMailSender.class);
        OfferMailDeliveryService service =
                new OfferMailDeliveryService(sender, "smtp.example.com", 587, "no-reply@tvn.example.test");

        assertThatThrownBy(() -> service.send(
                new OfferMailPayload("candidate@example.test", "Candidate", "Company", "Engineer",
                        null, "VND", null, null, Instant.now().plusSeconds(3600), null),
                CandidateContactDTO.builder().email("candidate@example.test").fullName("Candidate").build()))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE);
        verifyNoInteractions(sender);
    }

    @Test
    void sendsOnlyToProvidedCandidateThroughMailpit() {
        JavaMailSender sender = mock(JavaMailSender.class);
        OfferMailDeliveryService service =
                new OfferMailDeliveryService(sender, "mailpit", 1025, "no-reply@tvn.example.test");

        service.send(new OfferMailPayload(
                        "candidate@example.test", "Candidate", "Company", "Engineer",
                        null, "VND", null, null, Instant.now().plusSeconds(3600), null),
                CandidateContactDTO.builder().email("candidate@example.test").fullName("Candidate").build());

        var message = org.mockito.ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(message.capture());
        assertThat(message.getValue().getTo()).containsExactly("candidate@example.test");
    }
}
