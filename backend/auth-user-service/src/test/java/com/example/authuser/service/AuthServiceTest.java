package com.example.authuser.service;

import com.example.authuser.dto.AuthResponse;
import com.example.authuser.dto.LoginRequest;
import com.example.authuser.dto.UserInfo;
import com.example.authuser.entity.User;
import com.example.authuser.repository.CandidateProfileRepository;
import com.example.authuser.repository.UserRepository;
import com.example.authuser.security.JwtService;
import com.example.authuser.security.RevokedTokenStore;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {
    @Mock private UserRepository userRepository;
    @Mock private CandidateProfileRepository profileRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private RevokedTokenStore revokedTokenStore;
    @Mock private MailService mailService;

    private JwtService jwtService;
    private AuthService authService;
    private User user;

    @BeforeEach
    void setUp() {
        jwtService = new JwtService(
                "test-secret-that-is-long-enough-for-hmac-sha256-123456",
                60_000, 120_000, 60_000);
        authService = new AuthService(userRepository, profileRepository, passwordEncoder,
                jwtService, revokedTokenStore, mailService);
        user = new User();
        user.setId(42L);
        user.setEmail("candidate@example.test");
        user.setFullName("Synthetic Candidate");
        user.setPasswordHash("fixture-password-hash");
        user.setAvatarUrl("/api/users/42/avatar/" + "a".repeat(64) + ".png");
    }

    @Test
    void avatarUrlIsIncludedInSessionLoginAndRefreshWithoutChangingJwtClaims() {
        when(userRepository.findByEmail(user.getEmail())).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("fixture-password", user.getPasswordHash())).thenReturn(true);

        AuthResponse login = authService.login(new LoginRequest(user.getEmail(), "fixture-password"));
        assertThat(login.user().avatarUrl()).isEqualTo(user.getAvatarUrl());
        assertThat(jwtService.parse(login.accessToken()).get("type", String.class))
                .isEqualTo(JwtService.TYPE_ACCESS);
        assertThat(jwtService.parse(login.refreshToken()).get("type", String.class))
                .isEqualTo(JwtService.TYPE_REFRESH);
        assertThat(jwtService.parse(login.accessToken()).containsKey("avatarUrl")).isFalse();
        assertThat(jwtService.parse(login.refreshToken()).containsKey("avatarUrl")).isFalse();

        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        UserInfo session = authService.accessSession("Bearer " + login.accessToken());
        assertThat(session.avatarUrl()).isEqualTo(user.getAvatarUrl());

        when(revokedTokenStore.isRevoked(anyString())).thenReturn(false);
        AuthResponse refresh = authService.refresh(login.refreshToken());
        assertThat(refresh.user().avatarUrl()).isEqualTo(user.getAvatarUrl());
        assertThat(jwtService.parse(refresh.accessToken()).containsKey("avatarUrl")).isFalse();
        assertThat(jwtService.parse(refresh.refreshToken()).containsKey("avatarUrl")).isFalse();

        verify(userRepository, times(1)).findByEmail(user.getEmail());
        verify(userRepository, times(2)).findById(user.getId());
        verifyNoMoreInteractions(userRepository);
    }
}
