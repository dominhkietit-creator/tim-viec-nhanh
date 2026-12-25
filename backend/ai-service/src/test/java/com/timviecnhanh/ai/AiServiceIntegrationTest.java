package com.timviecnhanh.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import com.timviecnhanh.ai.domain.AiUsageLog;
import com.timviecnhanh.ai.repository.*;
import com.timviecnhanh.ai.service.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:aitest;MODE=MySQL;DB_CLOSE_DELAY=-1","spring.datasource.driver-class-name=org.h2.Driver","spring.jpa.hibernate.ddl-auto=create-drop","spring.flyway.enabled=false","app.ai.mode=RULES","app.ai.daily-request-limit=2","app.security.trust-gateway-headers=true","JWT_SECRET=test-secret-at-least-32-characters-long"})
@Transactional
class AiServiceIntegrationTest {
    @Autowired AiService service;
    @Autowired ObjectMapper json;
    @Autowired AnalysisRepository analyses;
    @Autowired MatchRepository matches;
    @Autowired SessionRepository sessions;
    @Autowired MessageRepository messages;
    @Autowired UsageRepository usage;
    @MockitoBean ExternalServices external;
    @MockitoBean UsageAudit audit;
    CvData cv(int version) throws Exception { return new CvData(7L,42L,version,"BUILDER",json.readTree("{\"personal\":{\"fullName\":\"Nguyễn Văn A\",\"email\":\"a@example.com\"},\"projects\":[{\"name\":\"Java app\"}]}"),List.of(new CvSkill(1L,"Java")),6,1); }
    JobData job(int version) { return new JobData(9L,version,"Java Intern","INTERN","INTERNSHIP","HCM",12,List.of(1L,2L),List.of(3L)); }
    StartInterview input() { return new StartInterview(7L,9L,InterviewType.MIXED,Difficulty.INTERN,3); }
    @BeforeEach void setup() throws Exception {
        when(external.cvForAi(42L,7L)).thenReturn(cv(1));
        when(external.skills()).thenReturn(List.of(new Skill(1L,"Java",List.of()),new Skill(2L,"Spring Boot",List.of()),new Skill(3L,"Docker",List.of())));
        when(external.jobs()).thenReturn(List.of(job(1)));
        when(external.quota(42L)).thenReturn(new Quota(5,2,0));
    }
    @Test void analysisIsIdempotentAndReusesVersionCache() {
        AnalysisView a=service.analyze(42L,7L,"analyze-0001");
        assertThat(service.analyze(42L,7L,"analyze-0001").id()).isEqualTo(a.id());
        assertThat(service.analyze(42L,7L,"analyze-0002").id()).isEqualTo(a.id());
        assertThat(analyses.count()).isEqualTo(1);
        assertThat(a.engine()).isEqualTo("RULES-v1:cv-v2");
        assertThat(a.extraction().email()).isEqualTo("a@example.com");
        verify(audit,times(1)).record(eq(42L),eq("CV_PARSE"),anyString(),any(),eq(true));
    }
    @Test void changedCvInvalidatesAnalysisAndOldKeyCannotBeReused() throws Exception {
        AnalysisView first=service.analyze(42L,7L,"analyze-0001");
        when(external.cvForAi(42L,7L)).thenReturn(cv(2));
        assertThatThrownBy(() -> service.analyze(42L,7L,"analyze-0001")).isInstanceOf(ResponseStatusException.class);
        assertThat(service.analyze(42L,7L,"analyze-0002").id()).isNotEqualTo(first.id());
    }
    @Test void matchingSnapshotsAreCachedAndChangedJdIsRecomputed() {
        MatchView first=service.match(42L,7L,9L);
        assertThat(first.overallScore()).isEqualTo(44.3);
        assertThat(service.match(42L,7L,9L).id()).isEqualTo(first.id());
        when(external.jobs()).thenReturn(List.of(job(2)));
        assertThatThrownBy(() -> service.matchDetail(42L,first.id())).isInstanceOf(ResponseStatusException.class);
        assertThat(service.match(42L,7L,9L).id()).isNotEqualTo(first.id());
        assertThat(matches.count()).isEqualTo(2);
    }
    @Test void unpublishedJobCannotBeReadFromCache() {
        MatchView first=service.match(42L,7L,9L); when(external.jobs()).thenReturn(List.of());
        assertThatThrownBy(() -> service.matchDetail(42L,first.id())).isInstanceOf(ResponseStatusException.class);
    }
    @Test void recommendationCountRespectsCurrentPlan() {
        when(external.jobs()).thenReturn(List.of(job(1),new JobData(10L,1,"Other","INTERN","INTERNSHIP","HCM",0,List.of(3L),List.of())));
        when(external.quota(42L)).thenReturn(new Quota(1,2,0));
        assertThat(service.recommend(42L,7L)).hasSize(1);
    }
    @Test void startIsIdempotentAndAnswersAdvanceOnlyOnce() {
        SessionView start=service.start(42L,input(),"session-0001");
        assertThat(service.start(42L,input(),"session-0001").id()).isEqualTo(start.id());
        assertThat(sessions.count()).isEqualTo(1);
        Answer answer=new Answer(1,"Ví dụ dự án Java của em đã có kiểm thử và kết quả cụ thể.");
        SessionView after=service.answer(42L,start.id(),answer);
        assertThat(after.messages()).hasSize(2); assertThat(after.answeredCount()).isEqualTo(1);
        assertThat(after.messages().get(1).aiQuestion()).contains("kết quả kiểm tra");
        assertThat(service.answer(42L,start.id(),answer).messages()).hasSize(2);
        assertThatThrownBy(() -> service.answer(42L,start.id(),new Answer(1,"Changed answer"))).isInstanceOf(ResponseStatusException.class);
    }
    @Test void cannotAnswerFutureQuestionsOrReadAnotherUsersSession() {
        SessionView start=service.start(42L,input(),"session-0001");
        assertThatThrownBy(() -> service.answer(42L,start.id(),new Answer(3,"Invalid future answer"))).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.session(43L,start.id())).isInstanceOf(ResponseStatusException.class);
    }
    @Test void finalAnswerCompletesSessionAndFinishCanBeRetried() {
        SessionView start=service.start(42L,input(),"session-0001");
        for(int i=1;i<=3;i++) service.answer(42L,start.id(),new Answer(i,"Ví dụ dự án Java, em kiểm thử và đo lường kết quả sau đó cải thiện."));
        SessionView finished=service.finish(42L,start.id(),false);
        assertThat(finished.status()).isEqualTo(SessionStatus.COMPLETED); assertThat(finished.answeredCount()).isEqualTo(3);
        assertThat(finished.overallScore()).isBetween(0d,100d);
        assertThat(finished.summaryFeedback()).contains("Điểm mạnh", "dẫn chứng cho kết quả");
    }
    @Test void cannotCompleteEmptyOrAnswerAbandonedSession() {
        SessionView start=service.start(42L,input(),"session-0001");
        assertThatThrownBy(() -> service.finish(42L,start.id(),false)).isInstanceOf(ResponseStatusException.class);
        service.finish(42L,start.id(),true);
        assertThatThrownBy(() -> service.answer(42L,start.id(),new Answer(1,"Late answer"))).isInstanceOf(ResponseStatusException.class);
    }
    @Test void deletingHistoryDoesNotResetMonthlyInterviewQuota() {
        service.start(42L,input(),"session-0001"); service.start(42L,input(),"session-0002");
        service.purge(42L);
        assertThat(messages.count()).isZero(); assertThat(service.history(42L,0,20).totalElements()).isZero();
        assertThatThrownBy(() -> service.start(42L,input(),"session-0003")).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(403));
    }
    @Test void revokedConsentBlocksCachedAnalysisAndHistory() {
        AnalysisView view=service.analyze(42L,7L,"analyze-0001");
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN)).when(external).requireConsent(42L);
        assertThatThrownBy(() -> service.analysis(42L,view.id())).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.history(42L,0,20)).isInstanceOf(ResponseStatusException.class);
        assertThatCode(() -> service.purge(42L)).doesNotThrowAnyException();
    }
    @Test void dailyLimitStopsNewGenerations() {
        for(int i=0;i<2;i++) { AiUsageLog log=new AiUsageLog(); log.setUserId(42L); log.setFeatureType("CV_PARSE"); log.setModelName("RULES-v1"); log.setStatus("SUCCESS"); usage.saveAndFlush(log); }
        assertThatThrownBy(() -> service.analyze(42L,7L,"analyze-0001")).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(429));
        verifyNoInteractions(audit);
    }
    @Test void adminStatsHaveZeroCostForLocalRules() {
        assertThat(service.totals(30).estimatedCostUsd()).isEqualByComparingTo("0");
    }
}
