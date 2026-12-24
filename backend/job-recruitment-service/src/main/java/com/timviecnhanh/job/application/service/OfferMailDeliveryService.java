package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.client.dto.CandidateContactDTO;
import com.timviecnhanh.job.application.entity.ApplicationOffer;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;

@Slf4j
@Service
public class OfferMailDeliveryService {
    private final JavaMailSender mailSender;
    private final String mailHost;
    private final int mailPort;
    private final String from;

    public OfferMailDeliveryService(
            JavaMailSender mailSender,
            @Value("${spring.mail.host:}") String mailHost,
            @Value("${spring.mail.port:0}") int mailPort,
            @Value("${app.offers.mail-from:no-reply@tvn.example.test}") String from) {
        this.mailSender = mailSender;
        this.mailHost = mailHost;
        this.mailPort = mailPort;
        this.from = from;
    }

    public void send(OfferMailPayload offer, CandidateContactDTO candidate) {
        if (!"mailpit".equalsIgnoreCase(mailHost) || mailPort != 1025) {
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Gửi Offer chỉ được bật qua Mailpit trên môi trường phát triển");
        }
        if (candidate == null || candidate.getEmail() == null || candidate.getEmail().isBlank()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,
                    "Không có email ứng viên hợp lệ để gửi Offer");
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(candidate.getEmail());
        message.setSubject("[Tìm Việc Nhanh] Thư mời nhận việc - " + offer.jobTitle());
        message.setText(renderBody(offer, candidate));
        try {
            mailSender.send(message);
        } catch (MailException ex) {
            log.warn("Mailpit từ chối gửi Offer: {}", ex.getClass().getSimpleName());
            throw new BusinessException(ErrorCode.UPSTREAM_SERVICE_UNAVAILABLE,
                    "Không thể gửi Offer qua Mailpit");
        }
    }

    private String renderBody(OfferMailPayload offer, CandidateContactDTO candidate) {
        StringBuilder body = new StringBuilder()
                .append("Xin chào ").append(candidate.getFullName()).append(",\n\n")
                .append("Doanh nghiệp ").append(offer.companyName())
                .append(" gửi lời mời nhận việc cho vị trí ").append(offer.jobTitle()).append(".\n");
        if (offer.salaryAmount() != null) {
            body.append("Mức lương: ").append(offer.salaryAmount()).append(' ')
                    .append(offer.currency()).append('\n');
        }
        if (offer.employmentType() != null) {
            body.append("Hình thức: ").append(offer.employmentType()).append('\n');
        }
        if (offer.employmentStartDate() != null) {
            body.append("Ngày bắt đầu dự kiến: ").append(offer.employmentStartDate()).append('\n');
        }
        if (offer.expiresAt() != null) {
            body.append("Thời hạn phản hồi: ")
                    .append(DateTimeFormatter.ISO_OFFSET_DATE_TIME.format(offer.expiresAt().atOffset(ZoneOffset.UTC)))
                    .append(" (UTC)\n");
        }
        if (offer.terms() != null && !offer.terms().isBlank()) {
            body.append("\nĐiều khoản:\n").append(offer.terms().trim()).append('\n');
        }
        return body.append("\nNhà tuyển dụng sẽ liên hệ để xác nhận phản hồi của bạn.").toString();
    }
}
