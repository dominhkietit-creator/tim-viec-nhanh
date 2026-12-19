package com.example.authuser.service;

import com.example.authuser.dto.AuthResponse;
import com.example.authuser.dto.LoginRequest;
import com.example.authuser.dto.MessageResponse;
import com.example.authuser.dto.RegisterRequest;
import com.example.authuser.dto.UserInfo;
import com.example.authuser.entity.CandidateProfile;
import com.example.authuser.entity.User;
import com.example.authuser.enums.Role;
import com.example.authuser.enums.UserStatus;
import com.example.authuser.repository.CandidateProfileRepository;
import com.example.authuser.repository.UserRepository;
import com.example.authuser.security.JwtService;
import com.example.authuser.security.RevokedTokenStore;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String GENERIC_VERIFY_MSG =
            "Nếu email tồn tại và chưa được xác thực, chúng tôi đã gửi hướng dẫn xác thực tới email đó.";
    private static final String GENERIC_FORGOT_MSG =
            "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu tới email đó.";

    private final UserRepository userRepo;
    private final CandidateProfileRepository profileRepo;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final RevokedTokenStore revokedTokens;
    private final MailService mailService;

    /** true chỉ ở môi trường dev: trả token trong response để test bằng Postman. */
    @Value("${app.dev.expose-tokens:false}")
    private boolean exposeTokens;

    // ---------------------------------------------------------------- đăng ký / đăng nhập
    @Transactional
    public AuthResponse register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepo.countByEmailIncludingDeleted(email) > 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email đã được sử dụng");
        }

        User u = new User();
        u.setEmail(email);
        u.setPasswordHash(encoder.encode(req.password()));
        u.setFullName(req.fullName());
        u.setPhone(req.phone());
        // KHÔNG cho tự đăng ký ADMIN
        u.setRole(req.role() == Role.RECRUITER ? Role.RECRUITER : Role.CANDIDATE);
        userRepo.save(u);

        if (u.getRole() == Role.CANDIDATE) {
            CandidateProfile p = new CandidateProfile();
            p.setUser(u);
            profileRepo.save(p);
        }
        try {
            mailService.sendVerification(u.getEmail(), u.getFullName(), jwt.verifyEmailToken(u));
        } catch (Exception e) {
            log.warn("Không gửi được email xác thực cho {}: {}", u.getEmail(), e.getMessage());
        }
        return toResponse(u);
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest req) {
        User u = userRepo.findByEmail(req.email().trim().toLowerCase())
                .filter(x -> encoder.matches(req.password(), x.getPasswordHash()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sai email hoặc mật khẩu"));
        if (u.getStatus() != UserStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tài khoản không khả dụng");
        }
        return toResponse(u);
    }

    @Transactional(readOnly = true)
    public AuthResponse refresh(String refreshToken) {
        try {
            Claims c = jwt.parse(refreshToken);
            if (!JwtService.TYPE_REFRESH.equals(c.get("type", String.class)) || revokedTokens.isRevoked(c.getId())) {
                throw new JwtException("invalid refresh token");
            }
            User u = userRepo.findById(Long.valueOf(c.getSubject()))
                    .filter(x -> x.getStatus() == UserStatus.ACTIVE)
                    .orElseThrow(() -> new JwtException("user invalid"));
            return toResponse(u);
        } catch (JwtException | IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token không hợp lệ");
        }
    }

    /** Đăng xuất: thu hồi Refresh Token (Access Token tự hết hạn sau thời gian ngắn). */
    public void logout(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return;
        }
        try {
            Claims c = jwt.parse(refreshToken);
            if (JwtService.TYPE_REFRESH.equals(c.get("type", String.class))) {
                revokedTokens.revoke(c.getId(), c.getExpiration());
            }
        } catch (JwtException | IllegalArgumentException ignored) {
            // token sai/hết hạn: coi như đã đăng xuất
        }
    }

    // ---------------------------------------------------------------- xác thực email
    @Transactional
    public MessageResponse verifyEmail(String token) {
        User u = resolve(token, JwtService.TYPE_VERIFY_EMAIL).user();
        if (!u.isEmailVerified()) {
            u.setEmailVerified(true);
            userRepo.save(u);
        }
        return MessageResponse.of("Xác thực email thành công");
    }

    @Transactional(readOnly = true)
    public MessageResponse resendVerification(String email) {
        String devToken = null;
        Optional<User> opt = userRepo.findByEmail(email.trim().toLowerCase());
        if (opt.isPresent() && !opt.get().isEmailVerified() && opt.get().getStatus() == UserStatus.ACTIVE) {
            User u = opt.get();
            String token = jwt.verifyEmailToken(u);
            mailService.sendVerification(u.getEmail(), u.getFullName(), token);
            if (exposeTokens) {
                devToken = token;
            }
        }
        return new MessageResponse(GENERIC_VERIFY_MSG, devToken);
    }

    // ---------------------------------------------------------------- quên / đặt lại mật khẩu
    @Transactional(readOnly = true)
    public MessageResponse forgotPassword(String email) {
        String devToken = null;
        Optional<User> opt = userRepo.findByEmail(email.trim().toLowerCase());
        if (opt.isPresent() && opt.get().getStatus() == UserStatus.ACTIVE) {
            User u = opt.get();
            String token = jwt.resetPasswordToken(u);
            mailService.sendPasswordReset(u.getEmail(), u.getFullName(), token);
            if (exposeTokens) {
                devToken = token;
            }
        }
        return new MessageResponse(GENERIC_FORGOT_MSG, devToken);
    }

    @Transactional
    public MessageResponse resetPassword(String token, String newPassword) {
        Resolved r = resolve(token, JwtService.TYPE_RESET_PASSWORD);
        User u = r.user();
        // token chỉ dùng 1 lần: sau khi mật khẩu đổi, dấu vân tay không còn khớp
        if (!JwtService.fingerprint(u.getPasswordHash()).equals(r.claims().get("ph", String.class))) {
            throw invalidToken();
        }
        u.setPasswordHash(encoder.encode(newPassword));
        userRepo.save(u);
        return MessageResponse.of("Đặt lại mật khẩu thành công");
    }

    // ---------------------------------------------------------------- tiện ích
    private record Resolved(User user, Claims claims) {
    }

    private Resolved resolve(String token, String expectedType) {
        try {
            Claims c = jwt.parse(token);
            if (!expectedType.equals(c.get("type", String.class))) {
                throw new JwtException("wrong token type");
            }
            User u = userRepo.findById(Long.valueOf(c.getSubject()))
                    .orElseThrow(() -> new JwtException("user not found"));
            return new Resolved(u, c);
        } catch (JwtException | IllegalArgumentException e) {
            throw invalidToken();
        }
    }

    private ResponseStatusException invalidToken() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, "Token không hợp lệ hoặc đã hết hạn");
    }

    private AuthResponse toResponse(User u) {
        return new AuthResponse(jwt.accessToken(u), jwt.refreshToken(u),
                new UserInfo(u.getId(), u.getEmail(), u.getFullName(), u.getRole()));
    }
}
