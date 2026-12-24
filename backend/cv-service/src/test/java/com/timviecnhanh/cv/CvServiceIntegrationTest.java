package com.timviecnhanh.cv;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.timviecnhanh.cv.api.Contracts.*;
import com.timviecnhanh.cv.repository.*;
import com.timviecnhanh.cv.service.*;
import com.timviecnhanh.storage.ImageProcessor;
import com.timviecnhanh.storage.ImageStore;
import com.timviecnhanh.storage.StoredImage;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.transaction.TestTransaction;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.mock.web.MockMultipartFile;
import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(properties={"spring.datasource.url=jdbc:h2:mem:cvtest;MODE=MySQL;DB_CLOSE_DELAY=-1", "spring.datasource.driver-class-name=org.h2.Driver", "spring.jpa.hibernate.ddl-auto=create-drop", "spring.flyway.enabled=false", "app.security.internal-token=test-internal-token", "app.security.trust-gateway-headers=true", "app.storage.images-path=${java.io.tmpdir}/tvn-cv-test-assets", "JWT_SECRET=test-secret-at-least-32-characters-long"})
@Transactional
class CvServiceIntegrationTest {
    @Autowired CvService service;
    @Autowired TemplateService templates;
    @Autowired ObjectMapper json;
    @Autowired OwnerRepository owners;
    @MockitoBean ExternalServices external;
    @MockitoBean PdfOperations pdf;
    @MockitoBean ImageProcessor imageProcessor;
    @MockitoBean ImageStore imageStore;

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

    @Test void duplicateCreatesIndependentCvAndKeepsTemplateAndSkills() throws Exception {
        CvView original=service.create(42L,input("CV gốc",null));
        CvView copy=service.duplicate(42L,original.id(),"CV bản sao");

        assertThat(copy.id()).isNotEqualTo(original.id());
        assertThat(copy.title()).isEqualTo("CV bản sao");
        assertThat(copy.version()).isEqualTo(1);
        assertThat(copy.templateId()).isEqualTo(original.templateId());
        assertThat(copy.skills()).extracting(SkillView::skillName).containsExactly("Java");
        assertThat(service.detail(42L,copy.id()).structuredContent())
                .isEqualTo(original.structuredContent());
    }

    @Test void portraitIsVersionedPrivateAndSharedWithoutCopyingAcrossDuplicate() throws Exception {
        CvView original=service.create(42L,input("CV gốc",null));
        byte[] bytes={1,2,3};
        StoredImage image=new StoredImage(bytes,"jpg","image/jpeg",10,10,"a".repeat(64));
        String key=image.sha256()+".jpg";
        when(imageProcessor.process(bytes)).thenReturn(image);
        when(imageStore.put("cv-portraits",42L,image)).thenReturn(key);
        when(imageStore.get("cv-portraits",42L,key)).thenReturn(java.util.Optional.of(image));
        MockMultipartFile file=new MockMultipartFile("file","portrait.jpg","image/jpeg",bytes);

        CvView uploaded=service.uploadPortrait(42L,original.id(),1,file);
        assertThat(uploaded.version()).isEqualTo(2);
        assertThat(uploaded.structuredContent().path("personal").path("avatarUrl").asText())
                .isEqualTo("/api/cvs/"+original.id()+"/portrait/"+key);
        assertThat(service.portrait(42L,original.id(),key).bytes()).containsExactly(bytes);

        CvView duplicate=service.duplicate(42L,original.id(),"CV copy");
        assertThat(duplicate.structuredContent().path("personal").path("avatarUrl").asText())
                .isEqualTo("/api/cvs/"+duplicate.id()+"/portrait/"+key);
        assertThat(service.portrait(42L,duplicate.id(),key).bytes()).containsExactly(bytes);
        assertThatThrownBy(() -> service.portrait(43L,original.id(),key))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(404));

        byte[] replacementBytes={4,5,6};
        StoredImage replacement=new StoredImage(replacementBytes,"jpg","image/jpeg",10,10,"b".repeat(64));
        String replacementKey=replacement.sha256()+".jpg";
        when(imageProcessor.process(replacementBytes)).thenReturn(replacement);
        when(imageStore.put("cv-portraits",42L,replacement)).thenReturn(replacementKey);
        when(imageStore.get("cv-portraits",42L,replacementKey)).thenReturn(java.util.Optional.of(replacement));
        CvView replaced=service.uploadPortrait(42L,original.id(),2,
                new MockMultipartFile("file","replacement.jpg","image/jpeg",replacementBytes));
        assertThat(replaced.version()).isEqualTo(3);
        assertThat(replaced.structuredContent().path("personal").path("avatarUrl").asText())
                .isEqualTo("/api/cvs/"+original.id()+"/portrait/"+replacementKey);
        assertThat(service.portrait(42L,original.id(),key).bytes()).containsExactly(bytes);
        assertThat(duplicate.structuredContent().path("personal").path("avatarUrl").asText())
                .isEqualTo("/api/cvs/"+duplicate.id()+"/portrait/"+key);

        CvView deleted=service.deletePortrait(42L,original.id(),3);
        assertThat(deleted.version()).isEqualTo(4);
        assertThat(deleted.structuredContent().path("personal").has("avatarUrl")).isFalse();
        assertThat(service.portrait(42L,original.id(),key).bytes()).containsExactly(bytes);
        assertThat(service.portrait(42L,original.id(),replacementKey).bytes()).containsExactly(replacementBytes);
        CvView restored=service.restore(42L,original.id(),2,4);
        assertThat(restored.version()).isEqualTo(5);
        assertThat(restored.structuredContent().path("personal").path("avatarUrl").asText())
                .isEqualTo("/api/cvs/"+original.id()+"/portrait/"+key);
        verify(imageStore,times(2)).put(eq("cv-portraits"),eq(42L),any());
    }

    @Test void uploadedPdfRemainsOriginalAndDoesNotAcceptPortraitMutation() {
        byte[] originalPdf={'%', 'P', 'D', 'F', '-', '1'};
        when(pdf.validate(any())).thenReturn(originalPdf);
        CvView uploaded=service.upload(42L,"Uploaded PDF",
                new MockMultipartFile("file","original.pdf","application/pdf",originalPdf));

        assertThat(service.file(42L,uploaded.id())).containsExactly(originalPdf);
        assertThatThrownBy(() -> service.uploadPortrait(42L,uploaded.id(),uploaded.version(),
                new MockMultipartFile("file","portrait.jpg","image/jpeg",new byte[]{1})))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(409));
        verifyNoInteractions(imageProcessor,imageStore);
    }

    @Test void portraitUploadRejectsStaleVersionBeforeWritingAsset() throws Exception {
        CvView cv=service.create(42L,input("CV",null));
        assertThatThrownBy(() -> service.uploadPortrait(42L,cv.id(),9,
                new MockMultipartFile("file","portrait.jpg","image/jpeg",new byte[]{1})))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(409));
        verifyNoInteractions(imageProcessor,imageStore);
    }

    @Test void presentationSettingsUseAllowlistAndRejectUnsafeHtml() throws Exception {
        CvInput valid=new CvInput("CV đẹp",null,
                json.readTree("{\"personal\":{\"fullName\":\"Nguyễn Văn A\"},\"presentation\":{\"primaryColor\":\"#329DD2\",\"fontFamily\":\"Inter\",\"fontSize\":14,\"lineHeight\":1.5,\"sectionSpacing\":16,\"pageSize\":\"A4\",\"sectionOrder\":[\"personal\",\"experience\"]},\"sections\":[{\"id\":\"personal\",\"type\":\"personal\",\"title\":\"Thông tin\",\"order\":10,\"visible\":true}]}"),
                List.of(),0,0,null);
        CvView cv=service.create(42L,valid);
        assertThat(cv.structuredContent().path("presentation").path("primaryColor").asText())
                .isEqualTo("#329DD2");

        CvInput unsafe=new CvInput("CV xấu",null,
                json.readTree("{\"personal\":{\"summary\":\"<script>alert(1)</script>\"}}"),
                List.of(),0,0,null);
        assertThatThrownBy(() -> service.create(42L,unsafe))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode().value()).isEqualTo(400));
    }

    @Test void canonicalizesLegacyVisibilityAndPrefersHiddenOnConflict() throws Exception {
        CvInput input=new CvInput("CV visibility",null,
                json.readTree("""
                    {
                      "personal":{"fullName":"Nguyễn Văn A"},
                      "experience":[{"role":"HIDDEN-MARKER"}],
                      "sections":[
                        {"id":"experience","type":"experience","order":10,"visible":true,"enabled":false}
                      ],
                      "design":{"hiddenSections":[]}
                    }
                    """),
                List.of(),0,0,null);
        CvView cv=service.create(42L,input);
        JsonNode section=cv.structuredContent().path("sections").get(0);
        assertThat(section.path("visible").asBoolean(true)).isFalse();
        assertThat(section.has("enabled")).isFalse();
        assertThat(service.applicationSnapshot(42L,cv.id()).structuredContent().has("experience")).isFalse();
    }

    @Test void preservesStructuredSkillsWhenSkillEntitiesAreEmpty() throws Exception {
        CvInput input=new CvInput("CV skills",null,
                json.readTree("""
                    {
                      "personal":{"fullName":"Nguyễn Văn A"},
                      "skills":[{"group":"Kỹ năng","items":["Java","Spring Boot"]}],
                      "technicalSkills":"Java, Spring Boot"
                    }
                    """),
                List.of(),0,0,null);

        CvView cv=service.create(42L,input);

        assertThat(cv.structuredContent().path("skills").get(0).path("items").get(0).asText())
                .isEqualTo("Java");
        assertThat(cv.structuredContent().path("technicalSkills").asText())
                .isEqualTo("Java, Spring Boot");
    }

    @Test void applicationSnapshotIsImmutableAtCvVersionAndOwnershipIsProtected() throws Exception {
        CvView original=service.create(42L,input("CV snapshot A",null));
        var snapshot=service.applicationSnapshot(42L,original.id());
        assertThat(snapshot.cvVersion()).isEqualTo(original.version());
        assertThat(snapshot.structuredContent().path("personal").path("fullName").asText())
                .isEqualTo("Nguyễn Văn A");

        CvView changed=service.update(42L,original.id(),
                new CvInput("CV snapshot B",original.templateId(),
                        json.readTree("{\"personal\":{\"fullName\":\"Nguyễn Văn B\"}}"),
                        original.skills().stream()
                                .map(skill -> new SkillInput(skill.skillId(),skill.proficiency(),skill.years()))
                                .toList(),6,2,original.version()));
        var snapshotAfterEdit=service.applicationSnapshot(42L,original.id());
        assertThat(snapshotAfterEdit.cvVersion()).isEqualTo(changed.version());
        assertThat(snapshotAfterEdit.structuredContent().path("personal").path("fullName").asText())
                .isEqualTo("Nguyễn Văn B");
        assertThatThrownBy(() -> service.applicationSnapshot(43L,original.id()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode().value()).isEqualTo(404));
    }

    @Test void applicationSnapshotExpectedVersionRejectsStaleClient() throws Exception {
        CvView original=service.create(42L,input("CV version A",null));
        assertThat(service.applicationSnapshot(42L,original.id(),original.version()).cvVersion())
                .isEqualTo(original.version());

        CvView changed=service.update(42L,original.id(),
                new CvInput("CV version B",original.templateId(),
                        json.readTree("{\"personal\":{\"fullName\":\"Nguyễn Văn B\"}}"),
                        original.skills().stream()
                                .map(skill -> new SkillInput(skill.skillId(),skill.proficiency(),skill.years()))
                                .toList(),6,2,original.version()));

        assertThatThrownBy(() -> service.applicationSnapshot(42L,original.id(),original.version()))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        ex -> assertThat(ex.getStatusCode().value()).isEqualTo(409));
        assertThat(service.applicationSnapshot(42L,original.id(),changed.version()).cvVersion())
                .isEqualTo(changed.version());
    }

    @Test void concurrentSnapshotAndUpdateNeverReturnsSilentNewVersion() throws Exception {
        CvView original=service.create(424242L,input("CV concurrent A",null));
        TestTransaction.flagForCommit();
        TestTransaction.end();
        when(pdf.render(anyString(),any(),anyList(),anyString())).thenReturn(new byte[]{1,2,3});
        CountDownLatch ready=new CountDownLatch(2);
        CountDownLatch start=new CountDownLatch(1);
        ExecutorService pool=Executors.newFixedThreadPool(2);
        try {
            var snapshot=pool.submit(() -> {
                ready.countDown();
                start.await();
                return service.applicationSnapshot(424242L,original.id(),original.version());
            });
            var update=pool.submit(() -> {
                ready.countDown();
                start.await();
                return service.update(424242L,original.id(),
                        new CvInput("CV concurrent B",original.templateId(),
                                json.readTree("{\"personal\":{\"fullName\":\"Nguyễn Văn B\"}}"),
                                original.skills().stream()
                                        .map(skill -> new SkillInput(skill.skillId(),skill.proficiency(),skill.years()))
                                        .toList(),6,2,original.version()));
            });
            ready.await();
            start.countDown();
            CvView changed=update.get();
            assertThat(changed.version()).isEqualTo(2);
            try {
                ApplicationSnapshotView captured=snapshot.get();
                assertThat(captured.cvVersion()).isEqualTo(original.version());
                assertThat(captured.pdf()).containsExactly(1,2,3);
            } catch (java.util.concurrent.ExecutionException exception) {
                assertThat(exception.getCause())
                        .isInstanceOfSatisfying(ResponseStatusException.class,
                                ex -> assertThat(ex.getStatusCode().value()).isEqualTo(409));
            }
            assertThat(service.applicationSnapshot(424242L,original.id(),changed.version()).cvVersion())
                    .isEqualTo(changed.version());
        } finally {
            pool.shutdownNow();
        }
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
