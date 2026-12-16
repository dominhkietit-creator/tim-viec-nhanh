package com.example.authuser.config;

import com.example.authuser.entity.User;
import com.example.authuser.enums.Role;
import com.example.authuser.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Tạo sẵn 1 tài khoản ADMIN khi khởi động nếu chưa có (vì /register không cho tạo ADMIN).
 * Đặt app.admin.email / app.admin.password (hoặc biến ADMIN_EMAIL / ADMIN_PASSWORD). Để trống để tắt.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdminSeeder implements ApplicationRunner {

    private final UserRepository userRepo;
    private final PasswordEncoder encoder;

    @Value("${app.admin.email:}")
    private String email;

    @Value("${app.admin.password:}")
    private String password;

    @Value("${app.admin.full-name:Quan tri vien}")
    private String fullName;

    @Override
    public void run(ApplicationArguments args) {
        if (email == null || email.isBlank() || password == null || password.isBlank()) {
            return;
        }
        String e = email.trim().toLowerCase();
        if (userRepo.countByEmailIncludingDeleted(e) > 0) {
            return;
        }
        User admin = new User();
        admin.setEmail(e);
        admin.setPasswordHash(encoder.encode(password));
        admin.setFullName(fullName);
        admin.setRole(Role.ADMIN);
        admin.setEmailVerified(true);
        userRepo.save(admin);
        log.info("Đã tạo tài khoản ADMIN mặc định: {}", e);
    }
}
