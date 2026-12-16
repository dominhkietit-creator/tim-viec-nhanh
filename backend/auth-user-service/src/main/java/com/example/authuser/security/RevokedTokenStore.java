package com.example.authuser.security;

import org.springframework.stereotype.Component;

import java.util.Date;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Danh sách Refresh Token đã đăng xuất (lưu theo jti đến khi token hết hạn).
 * Lưu trong bộ nhớ: mất khi khởi động lại và chỉ đúng với 1 instance.
 * Khi chạy nhiều instance, thay bằng Redis.
 */
@Component
public class RevokedTokenStore {

    private final Map<String, Long> revoked = new ConcurrentHashMap<>();

    public void revoke(String jti, Date expiresAt) {
        cleanup();
        if (jti != null && expiresAt != null) {
            revoked.put(jti, expiresAt.getTime());
        }
    }

    public boolean isRevoked(String jti) {
        return jti != null && revoked.containsKey(jti);
    }

    private void cleanup() {
        long now = System.currentTimeMillis();
        revoked.values().removeIf(exp -> exp < now);
    }
}
