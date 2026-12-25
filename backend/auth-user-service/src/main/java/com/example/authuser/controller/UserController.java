package com.example.authuser.controller;

import com.example.authuser.dto.ChangePasswordRequest;
import com.example.authuser.dto.RequestPasswordChangeOtp;
import com.example.authuser.dto.DeleteAccountRequest;
import com.example.authuser.dto.UpdateUserRequest;
import com.example.authuser.dto.UserResponse;
import com.example.authuser.service.UserService;
import com.example.authuser.service.AvatarService;
import com.example.authuser.service.PasswordOtpService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** Tài khoản của chính người dùng đang đăng nhập (mọi vai trò). */
@RestController
@RequestMapping("/api/users/me")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final PasswordOtpService passwordOtp;
    private final AvatarService avatars;

    @GetMapping
    public UserResponse me(@AuthenticationPrincipal Long userId) {
        return userService.getMe(userId);
    }

    @PatchMapping
    public UserResponse update(@AuthenticationPrincipal Long userId, @Valid @RequestBody UpdateUserRequest req) {
        return userService.updateMe(userId, req);
    }

    @PostMapping(value = "/avatar", consumes = "multipart/form-data")
    public UserResponse uploadAvatar(@AuthenticationPrincipal Long userId, @RequestPart("file") MultipartFile file) {
        return avatars.upload(userId, file);
    }

    @DeleteMapping("/avatar")
    public UserResponse deleteAvatar(@AuthenticationPrincipal Long userId) {
        return avatars.delete(userId);
    }

    @PostMapping("/password/otp")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void requestPasswordOtp(@AuthenticationPrincipal Long userId, @Valid @RequestBody RequestPasswordChangeOtp req) {
        if (!passwordOtp.requestChange(userId, req.currentPassword())) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Chưa gửi được email OTP. Vui lòng thử lại sau");
        }
    }

    @PutMapping("/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@AuthenticationPrincipal Long userId, @Valid @RequestBody ChangePasswordRequest req) {
        if (!passwordOtp.change(userId, req.otp(), req.newPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã OTP không hợp lệ, đã hết hạn hoặc hết lượt thử");
        }
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Long userId, @Valid @RequestBody DeleteAccountRequest req) {
        userService.deleteMe(userId, req.password());
    }
}
