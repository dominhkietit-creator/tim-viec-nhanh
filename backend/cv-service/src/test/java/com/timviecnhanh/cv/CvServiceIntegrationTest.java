package com.timviecnhanh.cv;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.cv.api.Contracts.*;
import com.timviecnhanh.cv.repository.*;
import com.timviecnhanh.cv.service.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.math.BigDecimal;
import java.util.List;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:cvtest;MODE=MySQL;DB_CLOSE_DELAY=-1", "spring.datasource.driver-class-name=org.h2.Driver", "spring.jpa.hibernate.ddl-auto=create-drop", "spring.flyway.enabled=false", "app.security.internal-token=test-internal-token", "app.security.trust-gateway-headers=true", "JWT_SECRET=test-secret-at-least-32-characters-long"})
@Transactional
class CvServiceIntegrationTest {
    @Autowired CvService service;
    @Autowired TemplateService templates;
    @Autowired ObjectMapper json;
    @Autowired OwnerRepository owners;
    @MockitoBean ExternalServices external;
    @MockitoBean PdfOperations pdf;

    CvInput input(String title,Integer version) throws Exception {
        return new CvInput(title,null,json.readTree("{\"personal\":{\"fullName\":\"Nguyễn Văn A\",\"email\":\"private@example.com\"}}"),
            List.of(new SkillInput(1L,Proficiency.INTERMEDIATE,new BigDecimal("1.5"))),6,2,version);
    }
    @BeforeEach void setup() { when(external.skillNames(List.of(1L))).thenReturn(java.util.Map.of(1L,"Java")); }

    @Test void applicationOwnershipIsIndependentOfPrimaryCvAndDiscovery() throws Exception {
        CvView first=service.create(42L,input("CV Java",null));
        CvView second=service.create(42L,input("CV SQL",null));
        assertThat(service.belongsTo(first.id(),42L)).isTrue();
        assertThat(service.belongsTo(second.id(),42L)).isTrue();
        assertThat(service.belongsTo(first.id(),43L)).isFalse();
        assertThat(service.belongsTo(Long.MAX_VALUE,42L)).isFalse();
    }
    @Test void createsEditsAndRestoresWithoutOverwritingHistory() throws Exception {
        CvView original=service.create(42L,input("CV Java",null));
        assertThat(original.isPrimary()).isTrue();
        CvView changed=service.update(42L,original.id(),input("CV Backend",1));
        assertThat(changed.version()).isEqualTo(2);
        CvView restored=service.restore(42L,original.id(),1,2);
        assertThat(restored.title()).isEqualTo("CV Java");
        assertThat(restored.version()).isEqualTo(3);
        assertThat(restored.skills()).extracting(SkillView::skillName).containsExactly("Java");
        assertThat(service.versions(42L,original.id(),0,20).totalElements()).isEqualTo(3);
    }
    @Test void hidesOtherCandidatesCvs() throws Exception {
        CvView cv=service.create(42L,input("Private",null));
        assertThatThrownBy(() -> service.detail(43L,cv.id())).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(404));
    }
    @Test void rejectsStaleEdits() throws Exception {
        CvView cv=service.create(42L,input("CV",null));
        assertThatThrownBy(() -> service.update(42L,cv.id(),input("Changed",9))).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(409));
    }
    @Test void switchesPrimaryAndDeletesHistory() throws Exception {
        CvView a=service.create(42L,input("First",null)), b=service.create(42L,input("Second",null));
        service.makePrimary(42L,b.id());
        assertThat(service.detail(42L,a.id()).isPrimary()).isFalse();
        assertThat(service.detail(42L,b.id()).isPrimary()).isTrue();
        service.delete(42L,b.id());
        assertThat(owners.findById(42L).orElseThrow().getPrimaryCvId()).isNull();
        assertThat(service.list(42L,0,20).totalElements()).isEqualTo(1);
    }
    @Test void summaryRequiresDiscoveryConsentAndContainsNoPersonalText() throws Exception {
        CvView cv=service.create(42L,input("Nguyễn Văn A private@example.com",null));
        Summary summary=service.summary(cv.id());
        verify(external).requireConsent(42L,false);
        assertThat(json.writeValueAsString(summary)).doesNotContain("Nguyễn Văn A","private@example.com");
        assertThat(summary.skills()).containsExactly("Java");
    }
    @Test void aiReadsRequireSeparateConsent() throws Exception {
        CvView cv=service.create(42L,input("CV",null));
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN)).when(external).requireConsent(42L,true);
        assertThatThrownBy(() -> service.aiData(cv.id())).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.aiFile(cv.id())).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(pdf);
    }
    @Test void recruiterCannotReadAnUnselectedCv() throws Exception {
        service.create(42L,input("Primary",null));
        CvView secondary=service.create(42L,input("Private draft",null));
        assertThatThrownBy(() -> service.summary(secondary.id())).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(404));
        verify(external,never()).requireConsent(anyLong(),anyBoolean());
    }
    @Test void rejectsDuplicateSkills() throws Exception {
        CvInput base=input("CV",null);
        CvInput duplicate=new CvInput(base.title(),null,base.structuredContent(),List.of(base.skills().get(0),base.skills().get(0)),0,0,null);
        assertThatThrownBy(() -> service.create(42L,duplicate)).isInstanceOf(ResponseStatusException.class);
    }
    @Test void premiumTemplatesCheckSubscriptionBeforeCreatingCv() throws Exception {
        TemplateView t=templates.save(null,new TemplateInput("Premium","premium",true,true,json.readTree("{\"accent\":\"#329DD2\",\"font\":\"sans\",\"layout\":\"single\"}")));
        CvInput base=input("CV",null);
        doThrow(new ResponseStatusException(org.springframework.http.HttpStatus.FORBIDDEN)).when(external).requirePremium(42L);
        assertThatThrownBy(() -> service.create(42L,new CvInput(base.title(),t.id(),base.structuredContent(),base.skills(),0,0,null))).isInstanceOf(ResponseStatusException.class);
    }
    @Test void skillUpdatesCreateRevisionWithoutLosingContent() throws Exception {
        CvView cv=service.create(42L,input("CV",null));
        CvView changed=service.updateSkills(42L,cv.id(),new SkillUpdate(1,List.of()));
        assertThat(changed.version()).isEqualTo(2);
        assertThat(changed.skills()).isEmpty();
        assertThat(changed.structuredContent().path("personal").path("fullName").asText()).isEqualTo("Nguyễn Văn A");
    }

    @Test void cvCheckIsPrivateReadOnlyAndDoesNotRequestAi() throws Exception {
        var cv=service.create(42L,input("CV Java",null));
        clearInvocations(external);
        var check=service.check(42L,cv.id());
        assertThat(check.suggestions()).hasSize(3);
        assertThat(check.suggestions().toString()).doesNotContain("private@example.com");
        assertThat(check.version()).isEqualTo(cv.version());
        assertThatThrownBy(() -> service.check(43L,cv.id())).isInstanceOfSatisfying(
                ResponseStatusException.class, ex -> assertThat(ex.getStatusCode().value()).isEqualTo(404));
        verifyNoInteractions(external);
    }

    @Test void primaryIdsFollowOwnerChangesAndOmitMissingProfiles() throws Exception {
        CvView first=service.create(42L,input("CV A",null));
        CvView next=service.create(42L,input("CV B",null));
        CvView other=service.create(43L,input("CV C",null));
        var ids=List.of(42L,43L,44L,42L);
        assertThat(service.primaryCvIds(ids)).hasSize(2).containsEntry(42L,first.id()).containsEntry(43L,other.id());
        service.makePrimary(42L,next.id());
        assertThat(service.primaryCvIds(ids)).containsEntry(42L,next.id());
        service.delete(42L,next.id());
        assertThat(service.primaryCvIds(ids)).hasSize(1).containsEntry(43L,other.id());
    }
    @Test void rejectsInvalidPrimaryLookupBatches() {
        for (List<Long> ids : List.of(List.<Long>of(),List.of(0L),java.util.Collections.nCopies(51,1L))) {
            assertThatThrownBy(() -> service.primaryCvIds(ids)).isInstanceOfSatisfying(ResponseStatusException.class,
                    ex -> assertThat(ex.getStatusCode().value()).isEqualTo(400));
        }
    }
}
