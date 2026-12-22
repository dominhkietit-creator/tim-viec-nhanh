package com.example.authuser.controller;

import com.example.authuser.dto.AuthResponse;
import com.example.authuser.dto.EmailRequest;
import com.example.authuser.dto.LoginRequest;
import com.example.authuser.dto.LogoutRequest;
import com.example.authuser.dto.MessageResponse;
import com.example.authuser.dto.RefreshRequest;
import com.example.authuser.dto.RegisterRequest;
import com.example.authuser.dto.ResetPasswordRequest;
import com.example.authuser.dto.VerifyEmailRequest;
import com.example.authuser.dto.UserInfo;
import com.example.authuser.service.AuthService;
import com.example.authuser.service.PasswordOtpService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final PasswordOtpService passwordOtp;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        return authService.register(req);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        return authService.login(req);
    }

    @GetMapping("/session")
    public UserInfo session(@RequestHeader(value = "Authorization", defaultValue = "") String authorization) {
        return authService.accessSession(authorization);
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest req) {
        return authService.refresh(req.refreshToken());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestBody(required = false) LogoutRequest req) {
        authService.logout(req == null ? null : req.refreshToken());
    }

    @PostMapping("/verify-email")
    public MessageResponse verifyEmail(@Valid @RequestBody VerifyEmailRequest req) {
        return authService.verifyEmail(req.token());
    }

    @PostMapping("/resend-verification")
    public MessageResponse resendVerification(@Valid @RequestBody EmailRequest req) {
        return authService.resendVerification(req.email());
    }

    @PostMapping("/forgot-password")
    public MessageResponse forgotPassword(@Valid @RequestBody EmailRequest req) {
        passwordOtp.requestReset(req.email());
        return MessageResponse.of("Nếu tài khoản có thể đặt lại mật khẩu, mã OTP sẽ được gửi tới email.");
    }

    @PostMapping("/reset-password")
    public MessageResponse resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        if (!passwordOtp.reset(req.email(), req.otp(), req.newPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã OTP không hợp lệ, đã hết hạn hoặc hết lượt thử");
        }
        return MessageResponse.of("Đặt lại mật khẩu thành công");
    }
}
