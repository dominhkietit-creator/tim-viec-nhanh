package com.timviecnhanh.ai.service;

import com.timviecnhanh.ai.api.Contracts.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class SmartScoringTest {
    private final CvData cv = new CvData(7L,42L,1,"BUILDER",null,List.of(),6,3);
    private final Extraction evidence = new Extraction(null,null,null,List.of(new Skill(1L,"Java",List.of())),List.of(),false);
    private final JobData job = new JobData(9L,1,"Java Backend Intern","INTERN","INTERNSHIP","TP. Hồ Chí Minh",
            12,List.of(1L),List.of(2L),"COLLEGE");

    private SmartMatch score(JobData jd, Preferences profile) {
        return SmartScoring.evaluate(new MatchingEngine().compare(cv,evidence,jd),cv,jd,profile);
    }

    @Test void fiveCriteriaUsePublishedWeights() {
        var result=score(job,new Preferences("BACHELOR","Java Backend","HCM","INTERNSHIP"));
        assertThat(result.criteria()).extracting(Criterion::score).containsExactly(75d,50d,100d,100d,100d);
        assertThat(result.evaluatedWeight()).isEqualTo(100);
        assertThat(result.overallScore()).isEqualTo(77.5);
    }

    @Test void missingProfileRenormalizesOnlyKnownComponents() {
        var result=score(job,new Preferences("OTHER",null," ",null));
        assertThat(result.evaluatedWeight()).isEqualTo(65);
        assertThat(result.overallScore()).isEqualTo(65.4);
    }

    @Test void noEvidenceGivesNoScore() {
        var jd=new JobData(9L,1,"Dev",null,"REMOTE","HCM",0,null,null,"NONE");
        var result=score(jd,new Preferences("COLLEGE",null,"HN",null));
        assertThat(result.evaluatedWeight()).isZero();
        assertThat(result.overallScore()).isNull();
    }

    @Test void knownMismatchesCountAndPartialWorkplaceMatchIsHalf() {
        var result=score(job,new Preferences("HIGH_SCHOOL","JavaScript","Hà Nội","INTERNSHIP"));
        assertThat(result.criteria()).extracting(Criterion::score).containsExactly(75d,50d,0d,0d,50d);
    }

    @Test void profileContextRequiresInternalAuthenticationAndConsent() {
        var builder=RestClient.builder();
        var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("http://auth/internal/candidates/42/ai-context"))
                .andExpect(header("X-Internal-Token","token"))
                .andExpect(headerDoesNotExist("X-User-Id"))
                .andExpect(headerDoesNotExist("X-User-Role"))
                .andRespond(withSuccess(
                        "{\"success\":true,\"data\":{\"educationLevel\":\"COLLEGE\",\"desiredPosition\":\"Java\"}}",
                        MediaType.APPLICATION_JSON));
        server.expect(requestTo("http://auth/internal/candidates/42/ai-context"))
                .andExpect(header("X-Internal-Token","token"))
                .andRespond(withStatus(org.springframework.http.HttpStatus.FORBIDDEN));
        var external=new ExternalServices(new ObjectMapper(),"cv","job","sub","http://auth","token",builder.build());
        assertThat(external.preferences(42L).desiredPosition()).isEqualTo("Java");
        assertThatThrownBy(() -> external.preferences(42L)).isInstanceOfSatisfying(ResponseStatusException.class,
                ex -> assertThat(ex.getStatusCode().value()).isEqualTo(403));
        server.verify();
    }
}
