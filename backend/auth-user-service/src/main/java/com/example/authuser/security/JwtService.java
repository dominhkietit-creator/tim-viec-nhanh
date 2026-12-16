package com.example.authuser.security;

import com.example.authuser.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtBuilder;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.UUID;

@Component
public class JwtService {

    public static final String TYPE_ACCESS = "access";
    public static final String TYPE_REFRESH = "refresh";
    public static final String TYPE_VERIFY_EMAIL = "verify-email";
    public static final String TYPE_RESET_PASSWORD = "reset-password";

    private final SecretKey key;
    private final long accessMs;
    private final long refreshMs;
    private final long verifyMs;
    private final long resetMs;

    public JwtService(@Value("${jwt.secret}") String secret,
                      @Value("${jwt.access-expiration-ms}") long accessMs,
                      @Value("${jwt.refresh-expiration-ms}") long refreshMs,
                      @Value("${jwt.verify-expiration-ms:86400000}") long verifyMs,
                      @Value("${jwt.reset-expiration-ms:1800000}") long resetMs) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.accessMs = accessMs;
        this.refreshMs = refreshMs;
        this.verifyMs = verifyMs;
        this.resetMs = resetMs;
    }

    public String accessToken(User u) {
        return build(u, TYPE_ACCESS, accessMs);
    }

    public String refreshToken(User u) {
        return build(u, TYPE_REFRESH, refreshMs);
    }

    public String verifyEmailToken(User u) {
        return build(u, TYPE_VERIFY_EMAIL, verifyMs);
    }

    public String resetPasswordToken(User u) {
        return build(u, TYPE_RESET_PASSWORD, resetMs);
    }

    /** Dấu vân tay của mật khẩu hiện tại: token đặt lại mật khẩu hết hiệu lực ngay khi mật khẩu đổi (dùng 1 lần). */
    public static String fingerprint(String passwordHash) {
        return Integer.toHexString(passwordHash.hashCode());
    }

    private String build(User u, String type, long ttl) {
        Date now = new Date();
        JwtBuilder b = Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(String.valueOf(u.getId()))
                .claim("role", u.getRole().name())
                .claim("email", u.getEmail())
                .claim("type", type)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + ttl));
        if (TYPE_RESET_PASSWORD.equals(type)) {
            b.claim("ph", fingerprint(u.getPasswordHash()));
        }
        return b.signWith(key).compact();
    }

    public Claims parse(String token) {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
    }
}
