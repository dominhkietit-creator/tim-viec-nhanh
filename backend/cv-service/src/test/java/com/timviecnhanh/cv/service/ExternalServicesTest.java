package com.timviecnhanh.cv.service;

import org.junit.jupiter.api.*;
import org.springframework.http.*;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class ExternalServicesTest {
    MockRestServiceServer server;
    ExternalServices external;
    @BeforeEach void setup() {
        var builder=RestClient.builder(); server=MockRestServiceServer.bindTo(builder).build();
        external=new ExternalServices("http://auth","http://sub","http://job","test-token",builder.build());
    }
    @AfterEach void verify() { server.verify(); }
    @Test void aiConsentDoesNotImplyDiscoveryConsent() {
        server.expect(requestTo("http://auth/internal/candidates/42/consents"))
            .andExpect(header("X-Internal-Token","test-token"))
            .andRespond(withSuccess("{\"success\":true,\"data\":{\"consentCvAnalysis\":true,\"consentRecruiterDiscovery\":false}}",MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> external.requireConsent(42L,false)).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(403));
    }
    @Test void allowsExplicitAiConsent() {
        server.expect(requestTo("http://auth/internal/candidates/42/consents"))
            .andRespond(withSuccess("{\"success\":true,\"data\":{\"consentCvAnalysis\":true}}",MediaType.APPLICATION_JSON));
        external.requireConsent(42L,true);
    }
    @Test void premiumAccessFailsClosedWhenUpstreamFails() {
        server.expect(requestTo("http://sub/internal/subs/42/cv-access")).andRespond(withServerError());
        assertThatThrownBy(() -> external.requirePremium(42L)).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(503));
    }
    @Test void premiumAccessRequiresExplicitPermission() {
        server.expect(requestTo("http://sub/internal/subs/42/cv-access"))
            .andRespond(withSuccess("{\"success\":true,\"data\":{}}",MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> external.requirePremium(42L)).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(403));
    }
    @Test void skillNamesComeFromCanonicalDictionary() {

        server.expect(requestTo("http://job/internal/skills?ids=1,2"))
            .andExpect(header("X-Internal-Token","test-token"))
            .andRespond(withSuccess("{\"success\":true,\"data\":[{\"id\":2,\"name\":\"SQL\"},{\"id\":1,\"name\":\"Java\"}]}",MediaType.APPLICATION_JSON));
        assertThat(external.skillNames(java.util.List.of(1L,2L))).containsEntry(1L,"Java").containsEntry(2L,"SQL");
    }
    @Test void missingSkillStopsSave() {
        server.expect(requestTo("http://job/internal/skills?ids=2"))
            .andRespond(withSuccess("{\"success\":true,\"data\":[]}",MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> external.skillNames(java.util.List.of(2L)))
                .isInstanceOfSatisfying(ResponseStatusException.class, e -> assertThat(e.getStatusCode().value()).isEqualTo(400));
    }
    @Test void emptySkillsNeedNoHttpRequest() {
        assertThat(external.skillNames(java.util.List.of())).isEmpty();
    }
}
