package com.example.authuser.controller;

import com.example.authuser.dto.AdminUserResponse;
import com.example.authuser.dto.PageResponse;
import com.example.authuser.dto.UpdateUserStatusRequest;
import com.example.authuser.enums.Role;
import com.example.authuser.enums.UserStatus;
import com.example.authuser.service.AdminUserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/users")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminUserController {

    private final AdminUserService adminUserService;

    @GetMapping
    public PageResponse<AdminUserResponse> list(@RequestParam(required = false) String keyword,
                                                @RequestParam(required = false) Role role,
                                                @RequestParam(required = false) UserStatus status,
                                                @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "20") int size) {
        return adminUserService.search(keyword, role, status, page, size);
    }

    @GetMapping("/{id}")
    public AdminUserResponse get(@PathVariable Long id) {
        return adminUserService.get(id);
    }

    @PatchMapping("/{id}/status")
    public AdminUserResponse updateStatus(@AuthenticationPrincipal Long adminId,
                                          @PathVariable Long id,
                                          @Valid @RequestBody UpdateUserStatusRequest req) {
        return adminUserService.updateStatus(adminId, id, req);
    }
}
