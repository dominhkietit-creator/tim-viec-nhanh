package com.timviecnhanh.ai.service;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.*;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class ExternalServicesTest {
    @Test void ownershipIsCheckedBeforeFetchingInternalCvData() {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("http://cv/api/cvs/7")).andExpect(header("X-User-Id","42")).andRespond(withStatus(HttpStatus.NOT_FOUND));
        var external=new ExternalServices(new ObjectMapper(),"http://cv","http://job","http://sub","http://auth","token",builder.build());
        assertThatThrownBy(() -> external.cvForAi(42L,7L)).isInstanceOf(ResponseStatusException.class); server.verify();
    }
    @Test void missingConsentFlagFailsClosed() {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("http://auth/internal/candidates/42/consents")).andExpect(header("X-Internal-Token","token")).andRespond(withSuccess("{\"success\":true,\"data\":{}}",MediaType.APPLICATION_JSON));
        var external=new ExternalServices(new ObjectMapper(),"http://cv","http://job","http://sub","http://auth","token",builder.build());
        assertThatThrownBy(() -> external.requireConsent(42L)).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(403)); server.verify();
    }
    @Test void unavailableSubscriptionServiceDoesNotGrantQuota() {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("http://sub/internal/subs/42/quota?role=CANDIDATE")).andRespond(withServerError());
        var external=new ExternalServices(new ObjectMapper(),"http://cv","http://job","http://sub","http://auth","token",builder.build());
        assertThatThrownBy(() -> external.quota(42L)).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(503)); server.verify();
    }
}
