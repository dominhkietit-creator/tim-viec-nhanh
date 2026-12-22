package com.example.authuser.service;

import com.example.authuser.entity.User;
import com.example.authuser.enums.UserStatus;
import com.example.authuser.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Locale;

@Service
public class PasswordOtpService {
    private static final Duration LIFE = Duration.ofMinutes(10);
    private static final Duration RESEND = Duration.ofMinutes(1);
    private static final int MAX_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private enum Purpose { RESET, CHANGE }

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final MailService mail;
    private final SecretKeySpec key;

    public PasswordOtpService(UserRepository users, PasswordEncoder encoder, MailService mail,
                              @Value("${jwt.secret}") String secret) {
        this.users = users;
        this.encoder = encoder;
        this.mail = mail;
        this.key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    @Transactional
    public void requestReset(String email) {
        users.lockByEmail(normalize(email)).filter(this::active)
                .filter(user -> !cooldown(user, Instant.now()))
                .ifPresent(user -> issue(user, Purpose.RESET));
    }

    @Transactional
    public boolean requestChange(long userId, String currentPassword) {
        User user = users.lockById(userId).filter(this::active)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!encoder.matches(currentPassword, user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu hiện tại không đúng");
        }
        if (cooldown(user, Instant.now())) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Vui lòng đợi 60 giây trước khi gửi lại mã");
        }
        return issue(user, Purpose.CHANGE);
    }

    @Transactional
    public boolean reset(String email, String otp, String newPassword) {
        return users.lockByEmail(normalize(email)).filter(this::active)
                .map(user -> confirm(user, Purpose.RESET, otp, newPassword)).orElse(false);
    }

    @Transactional
    public boolean change(long userId, String otp, String newPassword) {
        return users.lockById(userId).filter(this::active)
                .map(user -> confirm(user, Purpose.CHANGE, otp, newPassword)).orElse(false);
    }

    private boolean issue(User user, Purpose purpose) {
        var now = Instant.now();
        String code = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
        user.setPasswordOtpSentAt(now);
        user.setPasswordOtpPurpose(purpose.name());
        user.setPasswordOtpDigest(hash(user.getId(), purpose, code));
        user.setPasswordOtpAttempts(0);
        boolean sent = mail.sendPasswordOtp(user.getEmail(), code, purpose == Purpose.CHANGE);
        if (!sent) user.setPasswordOtpDigest(null);
        return sent;
    }

    private boolean confirm(User user, Purpose purpose, String otp, String password) {
        if (!purpose.name().equals(user.getPasswordOtpPurpose()) || user.getPasswordOtpDigest() == null
                || user.getPasswordOtpSentAt() == null || user.getPasswordOtpAttempts() >= MAX_ATTEMPTS
                || !Instant.now().isBefore(user.getPasswordOtpSentAt().plus(LIFE))) {
            return false;
        }
        if (!MessageDigest.isEqual(user.getPasswordOtpDigest().getBytes(StandardCharsets.US_ASCII),
                hash(user.getId(), purpose, otp).getBytes(StandardCharsets.US_ASCII))) {
            user.setPasswordOtpAttempts(user.getPasswordOtpAttempts() + 1);
            return false;
        }
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới vượt quá 72 byte");
        }
        if (encoder.matches(password, user.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải khác mật khẩu hiện tại");
        }
        user.setPasswordHash(encoder.encode(password));
        user.setCredentialsVersion(user.getCredentialsVersion() + 1);
        user.setPasswordOtpDigest(null);
        user.setPasswordOtpPurpose(null);
        user.setPasswordOtpAttempts(0);
        return true;
    }

    private String hash(long userId, Purpose purpose, String code) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            String payload = "tvn-password-otp:" + userId + ":" + purpose + ":" + code;
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Không thể lưu mã OTP", e);
        }
    }

    private boolean cooldown(User user, Instant now) {
        return user.getPasswordOtpSentAt() != null && now.isBefore(user.getPasswordOtpSentAt().plus(RESEND));
    }

    private boolean active(User user) {
        return user.getStatus() == UserStatus.ACTIVE;
    }

    private String normalize(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
