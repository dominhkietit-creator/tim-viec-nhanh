package com.example.authuser.controller;

import com.example.authuser.dto.ChangePasswordRequest;
import com.example.authuser.dto.DeleteAccountRequest;
import com.example.authuser.dto.UpdateUserRequest;
import com.example.authuser.dto.UserResponse;
import com.example.authuser.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Tài khoản của chính người dùng đang đăng nhập (mọi vai trò). */
@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping
    public UserResponse me(@AuthenticationPrincipal Long userId) {
        return userService.getMe(userId);
    }

    @PatchMapping
    public UserResponse update(@AuthenticationPrincipal Long userId, @Valid @RequestBody UpdateUserRequest req) {
        return userService.updateMe(userId, req);
    }

    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@AuthenticationPrincipal Long userId, @Valid @RequestBody ChangePasswordRequest req) {
        userService.changePassword(userId, req);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Long userId, @Valid @RequestBody DeleteAccountRequest req) {
        userService.deleteMe(userId, req.password());
    }
}
