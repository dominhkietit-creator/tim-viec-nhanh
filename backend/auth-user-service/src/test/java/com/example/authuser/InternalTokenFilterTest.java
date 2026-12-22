package com.example.authuser;

import com.example.authuser.security.InternalTokenFilter;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;

class InternalTokenFilterTest {
    @Test
    void rejectsMissingInvalidAndUnconfiguredTokens() throws Exception {
        for (String expected : new String[]{"test-token", ""}) {
            for (String provided : new String[]{"", "wrong"}) {
                var request = new MockHttpServletRequest();
                request.setServletPath("/internal/candidates/42/contact");
                request.addHeader("X-Internal-Token", provided);
                var response = new MockHttpServletResponse();
                var called = new AtomicBoolean();
                new InternalTokenFilter(expected).doFilter(request, response, (req, res) -> called.set(true));
                assertThat(response.getStatus()).isEqualTo(401);
                assertThat(called).isFalse();
            }
        }
    }

    @Test
    void allowsValidInternalCallsAndDoesNotBlockPublicRoutes() throws Exception {
        for (String path : new String[]{"/internal/candidates/discoverable", "/api/auth/login"}) {
            var request = new MockHttpServletRequest();
            request.setServletPath(path);
            if (path.startsWith("/internal")) request.addHeader("X-Internal-Token", "test-token");
            var called = new AtomicBoolean();
            new InternalTokenFilter("test-token").doFilter(request, new MockHttpServletResponse(),
                    (req, res) -> called.set(true));
            assertThat(called).isTrue();
        }
    }
}
