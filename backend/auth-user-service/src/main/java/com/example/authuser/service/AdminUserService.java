package com.example.authuser.service;

import com.example.authuser.dto.AdminUserResponse;
import com.example.authuser.dto.PageResponse;
import com.example.authuser.dto.UpdateUserStatusRequest;
import com.example.authuser.entity.User;
import com.example.authuser.enums.Role;
import com.example.authuser.enums.UserStatus;
import com.example.authuser.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminUserService {

    private final UserRepository userRepo;

    @Transactional(readOnly = true)
    public PageResponse<AdminUserResponse> search(String keyword, Role role, UserStatus status, int page, int size) {
        String kw = (keyword == null || keyword.isBlank()) ? null : "%" + keyword.trim().toLowerCase() + "%";
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100),
                Sort.by(Sort.Direction.DESC, "createdAt", "id"));
        Page<User> result = userRepo.search(role, status, kw, pageable);
        return PageResponse.of(result.map(AdminUserResponse::from));
    }

    @Transactional(readOnly = true)
    public AdminUserResponse get(Long id) {
        return AdminUserResponse.from(find(id));
    }

    @Transactional
    public AdminUserResponse updateStatus(Long adminId, Long id, UpdateUserStatusRequest req) {
        if (adminId != null && adminId.equals(id)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Không thể đổi trạng thái của chính mình");
        }
        User u = find(id);
        UserStatus old = u.getStatus();
        u.setStatus(req.status());
        log.info("ADMIN {} đổi trạng thái user {}: {} -> {} (lý do: {})",
                adminId, id, old, req.status(), req.reason());
        return AdminUserResponse.from(u);
    }

    private User find(Long id) {
        return userRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));
    }
}
