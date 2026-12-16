package com.example.authuser.service;

import com.example.authuser.dto.ChangePasswordRequest;
import com.example.authuser.dto.UpdateUserRequest;
import com.example.authuser.dto.UserResponse;
import com.example.authuser.entity.User;
import com.example.authuser.enums.Role;
import com.example.authuser.enums.UserStatus;
import com.example.authuser.repository.CandidateProfileRepository;
import com.example.authuser.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepo;
    private final CandidateProfileRepository profileRepo;
    private final PasswordEncoder encoder;

    @Transactional(readOnly = true)
    public UserResponse getMe(Long userId) {
        return UserResponse.from(find(userId));
    }

    @Transactional
    public UserResponse updateMe(Long userId, UpdateUserRequest req) {
        User u = find(userId);
        if (req.fullName() != null) {
            String name = req.fullName().trim();
            if (name.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Họ tên không được để trống");
            }
            u.setFullName(name);
        }
        if (req.phone() != null) {
            u.setPhone(req.phone().isBlank() ? null : req.phone().trim());
        }
        if (req.avatarUrl() != null) {
            u.setAvatarUrl(req.avatarUrl().isBlank() ? null : req.avatarUrl().trim());
        }
        return UserResponse.from(u);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req) {
        User u = find(userId);
        if (!encoder.matches(req.currentPassword(), u.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu hiện tại không đúng");
        }
        if (req.currentPassword().equals(req.newPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu mới phải khác mật khẩu hiện tại");
        }
        u.setPasswordHash(encoder.encode(req.newPassword()));
    }

    /** Xóa mềm: đặt deleted_at, tắt toàn bộ consent để ẩn khỏi Discovery/AI. */
    @Transactional
    public void deleteMe(Long userId, String password) {
        User u = find(userId);
        if (!encoder.matches(password, u.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu xác nhận không đúng");
        }
        if (u.getRole() == Role.ADMIN) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tài khoản ADMIN không thể tự xóa");
        }
        profileRepo.findByUserId(userId).ifPresent(p -> {
            p.setConsentCvAnalysis(false);
            p.setConsentRecruiterDiscovery(false);
            p.setConsentUpdatedAt(LocalDateTime.now());
        });
        u.setStatus(UserStatus.INACTIVE);
        u.setDeletedAt(LocalDateTime.now());
    }

    private User find(Long userId) {
        return userRepo.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
    }
}
