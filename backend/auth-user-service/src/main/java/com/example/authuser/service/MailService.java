package com.example.authuser.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Gửi email xác thực / đặt lại mật khẩu.
 * Nếu chưa cấu hình SMTP (spring.mail.host) thì chỉ ghi nội dung email vào log để test khi phát triển.
 */
@Slf4j
@Service
public class MailService {

    private final ObjectProvider<JavaMailSender> senderProvider;
    private final String from;
    private final String frontendUrl;

    public MailService(ObjectProvider<JavaMailSender> senderProvider,
                       @Value("${app.mail.from:no-reply@tvn.vn}") String from,
                       @Value("${app.frontend-url:http://localhost:3000}") String frontendUrl) {
        this.senderProvider = senderProvider;
        this.from = from;
        this.frontendUrl = frontendUrl;
    }

    public void sendVerification(String to, String fullName, String token) {
        String link = frontendUrl + "/verify-email?token=" + token;
        send(to, "[Tìm Việc Nhanh] Xác thực email của bạn",
                "Xin chào " + fullName + ",\n\nVui lòng bấm vào liên kết sau để xác thực email (hiệu lực 24 giờ):\n"
                        + link + "\n\nNếu bạn không đăng ký tài khoản, hãy bỏ qua email này.");
    }

    public boolean sendPasswordOtp(String to, String otp, boolean change) {
        JavaMailSender sender = senderProvider.getIfAvailable();
        if (sender == null) return false;
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(to);
        message.setSubject("[Tìm Việc Nhanh] Mã xác nhận " + (change ? "đổi mật khẩu" : "đặt lại mật khẩu"));
        message.setText("Mã OTP của bạn: " + otp + "\n\nMã có hiệu lực 10 phút và chỉ dùng một lần. "
                + "Nếu bạn không yêu cầu, hãy bỏ qua email này.");
        try {
            sender.send(message);
            return true;
        } catch (org.springframework.mail.MailException e) {
            log.warn("Không gửi được email OTP: {}", e.getClass().getSimpleName());
            return false;
        }
    }

    private void send(String to, String subject, String body) {
        JavaMailSender sender = senderProvider.getIfAvailable();
        if (sender == null) {
            log.warn("[DEV-MAIL] Chưa cấu hình SMTP, không gửi email thật.\n  To: {}\n  Subject: {}\n  {}", to, subject, body);
            return;
        }
        try {
            SimpleMailMessage m = new SimpleMailMessage();
            m.setFrom(from);
            m.setTo(to);
            m.setSubject(subject);
            m.setText(body);
            sender.send(m);
        } catch (Exception e) {
            log.error("Gửi email tới {} thất bại: {}", to, e.getMessage());
        }
    }
}
