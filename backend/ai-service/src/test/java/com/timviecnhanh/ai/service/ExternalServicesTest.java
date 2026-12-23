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
        server.expect(requestTo("http://cv/internal/cvs/7/owned-by/42"))
                .andExpect(header("X-Internal-Token","token"))
                .andExpect(headerDoesNotExist("X-User-Id"))
                .andExpect(headerDoesNotExist("X-User-Role"))
                .andExpect(headerDoesNotExist("Authorization"))
                .andRespond(withSuccess("{\"success\":true,\"data\":false}",MediaType.APPLICATION_JSON));
        var external=new ExternalServices(new ObjectMapper(),"http://cv","http://job","http://sub","http://auth","token",builder.build());
        assertThatThrownBy(() -> external.cvForAi(42L,7L))
                .isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(404));
        server.verify();
    }
    @Test void ownedCvUsesInternalTokenOnlyAfterOwnershipCheck() {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("http://cv/internal/cvs/7/owned-by/42"))
                .andExpect(header("X-Internal-Token","token"))
                .andRespond(withSuccess("{\"success\":true,\"data\":true}",MediaType.APPLICATION_JSON));
        server.expect(requestTo("http://cv/internal/cvs/7/ai-data"))
                .andExpect(header("X-Internal-Token","token"))
                .andExpect(headerDoesNotExist("X-User-Id"))
                .andExpect(headerDoesNotExist("X-User-Role"))
                .andExpect(headerDoesNotExist("Authorization"))
                .andRespond(withSuccess(
                        "{\"success\":true,\"data\":{\"id\":7,\"candidateId\":42,\"version\":1,\"sourceType\":\"BUILDER\",\"structuredContent\":{},\"skills\":[],\"totalExperienceMonths\":6,\"projectCount\":3}}",
                        MediaType.APPLICATION_JSON));
        var external=new ExternalServices(new ObjectMapper(),"http://cv","http://job","http://sub","http://auth","token",builder.build());

        assertThat(external.cvForAi(42L,7L).candidateId()).isEqualTo(42L);
        server.verify();
    }
    @Test void aiContextUsesAnInternalServiceCallAndRequiresExplicitConsent() {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("http://auth/internal/candidates/42/ai-context"))
                .andExpect(header("X-Internal-Token","token"))
                .andExpect(headerDoesNotExist("X-User-Id"))
                .andExpect(headerDoesNotExist("X-User-Role"))
                .andExpect(headerDoesNotExist("Authorization"))
                .andRespond(withSuccess("{\"success\":true,\"data\":{\"educationLevel\":\"COLLEGE\",\"desiredPosition\":\"Java\",\"desiredLocation\":\"HCM\",\"desiredWorkType\":\"FULL_TIME\"}}",MediaType.APPLICATION_JSON));
        var external=new ExternalServices(new ObjectMapper(),"http://cv","http://job","http://sub","http://auth","token",builder.build());
        var preferences=external.preferences(42L);
        assertThat(preferences.desiredPosition()).isEqualTo("Java");
        assertThat(preferences.desiredLocation()).isEqualTo("HCM");
        server.verify();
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
