package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import com.timviecnhanh.ai.domain.*;
import com.timviecnhanh.ai.repository.*;
import java.util.*;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class MatchingServiceTest {
    private final AccountRepository accounts=mock(AccountRepository.class);
    private final MatchRepository matches=mock(MatchRepository.class);
    private final ExternalServices external=mock(ExternalServices.class);
    private final UsageAudit audit=mock(UsageAudit.class);
    private final ObjectMapper json=new ObjectMapper();
    private final AiService service=new AiService(accounts,null,matches,null,null,null,
            mock(UsageRepository.class),external,new CvExtractor(),new MatchingEngine(),
            null,null,null,audit,json);

    @Test void disabledPlanBlocksDirectAndCachedReads() {
        when(external.quota(42L)).thenReturn(new Quota(0,0,0));
        for(Runnable call: List.<Runnable>of(
                () -> service.match(42L,7L,9L),
                () -> service.matchDetail(42L,1L),
                () -> service.skillGap(42L,1L),
                () -> service.recommend(42L,7L))) {
            assertThatThrownBy(call::run).isInstanceOfSatisfying(ResponseStatusException.class,
                    ex -> assertThat(ex.getStatusCode().value()).isEqualTo(403));
        }
        verifyNoInteractions(matches,accounts,audit);
    }

    @Test void skillGapUsesOwnedSnapshotWithoutNewAiRequest() throws Exception {
        var cv=new CvData(7L,42L,1,"BUILDER",json.createObjectNode(),List.of(),6,0);
        var job=new JobData(9L,1,"Dev","INTERN","FULL_TIME","HCM",12,List.of(1L,2L),List.of(2L,3L));
        var java=new Skill(1L,"Java",List.of());
        var evidence=new Extraction(null,null,null,List.of(java),List.of(),false);
        var row=new JobMatch();
        row.setId(8L);
        row.setCvId(7L);
        row.setJobId(9L);
        row.setCvVersion(1);
        row.setJobVersion(1);
        row.setAlgorithm(MatchingEngine.VERSION);
        row.setResultJson(json.writeValueAsString(new MatchingEngine().compare(cv,evidence,job)));
        when(external.quota(42L)).thenReturn(new Quota(5,0,0));
        when(matches.findByIdAndUserId(8L,42L)).thenReturn(Optional.of(row));
        when(external.cvForAi(42L,7L)).thenReturn(cv);
        when(external.jobs()).thenReturn(List.of(job));
        when(external.skills()).thenReturn(List.of(java,new Skill(2L,"SQL",List.of())));
        var gap=service.skillGap(42L,8L);
        assertThat(gap.matchedRequired()).containsExactly(new SkillLabel(1L,"Java"));
        assertThat(gap.missingRequired()).containsExactly(new SkillLabel(2L,"SQL"));
        assertThat(gap.missingPreferred()).containsExactly(new SkillLabel(3L,null));
        assertThat(gap.experienceGapMonths()).isEqualTo(6);
        row.setJobVersion(2);
        assertThatThrownBy(() -> service.skillGap(42L,8L)).isInstanceOfSatisfying(
                ResponseStatusException.class,ex -> assertThat(ex.getStatusCode().value()).isEqualTo(409));
        verify(external,times(1)).skills();
        verifyNoInteractions(audit,accounts);
    }

    @Test void cannotReadSomeoneElsesGaps() {
        when(external.quota(43L)).thenReturn(new Quota(5,0,0));
        assertThatThrownBy(() -> service.skillGap(43L,8L)).isInstanceOfSatisfying(
                ResponseStatusException.class,ex -> assertThat(ex.getStatusCode().value()).isEqualTo(404));
        verify(matches).findByIdAndUserId(8L,43L);
        verify(external,never()).skills();
    }

    @Test void uploadedCvWithoutDeclaredMonthsDoesNotInventExperienceGap() {
        var cv=new CvData(7L,42L,1,"UPLOAD",null,List.of(),0,0);
        var job=new JobData(9L,1,"Dev","INTERN","FULL_TIME","HCM",12,null,null);
        var engine=new MatchingEngine();
        var view=engine.compare(cv,new Extraction(null,null,null,List.of(),List.of(),true),job);
        var gap=engine.skillGap(view,cv,job,List.of());
        assertThat(gap.experienceGapMonths()).isNull();
        assertThat(gap.guidance()).contains("chưa có danh sách");
    }

    @Test void batchesReadsAndRecomputesOnlyChangedJobs() {
        when(external.quota(42L)).thenReturn(new Quota(2,0,0));
        when(accounts.lock(42L)).thenReturn(Optional.of(new AiAccount()));
        var cv=new CvData(7L,42L,1,"BUILDER",json.createObjectNode(),List.of(),12,0);
        when(external.cvForAi(42L,7L)).thenReturn(cv);
        var jobs=new ArrayList<>(LongStream.rangeClosed(1,501)
                .mapToObj(i -> new JobData(i,1,"Dev","INTERN","FULL_TIME","HCM",12,List.of(),List.of()))
                .toList());
        jobs.add(new JobData(501L,2,"Dev","INTERN","FULL_TIME","HCM",24,List.of(),List.of()));
        when(external.jobs()).thenReturn(jobs);
        List<JobMatch> saved=new ArrayList<>();
        when(matches.save(any(JobMatch.class))).thenAnswer(inv -> {
            JobMatch row=inv.getArgument(0);
            row.setId((long)saved.size()+1);
            saved.add(row);
            return row;
        });
        when(matches.findByUserIdAndCvIdAndCvVersionAndAlgorithmAndJobIdIn(
                eq(42L),eq(7L),eq(1),eq(MatchingEngine.VERSION),anyCollection()))
                .thenAnswer(inv -> {
                    Collection<Long> ids=inv.getArgument(4);
                    assertThat(ids.size()).isBetween(1,500);
                    return saved.stream().filter(row -> ids.contains(row.getJobId())).toList();
                });
        assertThat(service.recommend(42L,7L)).extracting(MatchView::jobId).containsExactly(1L,2L);
        assertThat(saved).hasSize(501);
        assertThat(saved.get(500).getJobVersion()).isEqualTo(2);
        service.recommend(42L,7L);
        assertThat(saved).hasSize(501);
        verify(external,times(1)).skills();
        jobs.set(0,new JobData(1L,2,"Dev","INTERN","FULL_TIME","HCM",24,List.of(),List.of()));
        assertThat(service.recommend(42L,7L)).extracting(MatchView::jobId).containsExactly(2L,3L);
        assertThat(saved).hasSize(502);
        verify(matches,times(6)).findByUserIdAndCvIdAndCvVersionAndAlgorithmAndJobIdIn(
                eq(42L),eq(7L),eq(1),eq(MatchingEngine.VERSION),anyCollection());
    }
}
