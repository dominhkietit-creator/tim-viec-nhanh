package com.timviecnhanh.ai.service;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import org.apache.pdfbox.pdmodel.*;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.io.ByteArrayOutputStream;
import java.util.List;
import static org.assertj.core.api.Assertions.*;

class EngineTest {
    ObjectMapper json=new ObjectMapper();
    @Test void onlyCvValuesProvideEvidenceAndSpacingDoesNotHideSkills() throws Exception {
        var content=json.readTree("""
            {"java":false,"projects":[{"description":"Spring\\n  Boot, phan tich du lieu, C#"}]}
            """);
        var cv=new CvData(1L,42L,1,"BUILDER",content,List.of(),0,0);
        var skills=List.of(new Skill(1L,"Java",List.of()),new Skill(2L,"Spring Boot",List.of()),
                new Skill(3L,"Data Analysis",List.of("Phân tích dữ liệu")),new Skill(4L,"C",List.of()));
        var data=new CvExtractor().extract(cv,null,skills);
        assertThat(data.skills()).extracting(Skill::id).containsExactly(2L,3L);
        var job=new JobData(9L,1,"Developer","INTERN","FULL_TIME","HCM",0,List.of(1L,2L),List.of(3L));
        assertThat(new MatchingEngine().compare(cv,data,job).overallScore()).isEqualTo(57.1);
    }
    @Test void skillAliasesUseBoundariesRatherThanSubstringMatches() {
        CvExtractor extractor=new CvExtractor();
        assertThat(extractor.matches("JavaScript and CSS",new Skill(1L,"Java",List.of()))).isFalse();
        assertThat(extractor.matches("C++ developer",new Skill(1L,"C",List.of()))).isFalse();
        assertThat(extractor.matches("reactjs project",new Skill(1L,"React",List.of("ReactJS")))).isTrue();
    }
    @Test void emptyRequirementsProduceUnknownScoreInsteadOfInventedPerfectMatch() throws Exception {
        CvData cv=new CvData(1L,42L,1,"BUILDER",json.readTree("{}"),List.of(),0,0);
        var score=new MatchingEngine().compare(cv,new Extraction(null,null,null,List.of(),List.of(),false),
            new JobData(9L,1,"Role","INTERN","INTERNSHIP","HCM",0,List.of(),List.of()));
        assertThat(score.overallScore()).isNull(); assertThat(score.skillScore()).isNull(); assertThat(score.experienceScore()).isNull();
    }
    @Test void matchingDoesNotUseNameAgeOrGender() throws Exception {
        CvData cv=new CvData(1L,42L,1,"BUILDER",json.readTree("{\"personal\":{\"name\":\"A\",\"age\":21,\"gender\":\"X\"}}"),List.of(),12,0);
        var job=new JobData(9L,1,"Java","INTERN","FULL_TIME","HCM",12,List.of(1L),List.of());
        var evidence=new Extraction("A",null,null,List.of(new Skill(1L,"Java",List.of())),List.of(),false);
        assertThat(new MatchingEngine().compare(cv,evidence,job).overallScore()).isEqualTo(100);
    }

    @Test void v1BaselineCharacterizesSkillOnlyExperienceOnlyMissingAndIncompleteInputs() throws Exception {
        MatchingEngine engine = new MatchingEngine();
        var skill = new Skill(1L, "Java", List.of());
        var evidence = new Extraction(null, null, null, List.of(skill), List.of("skills"), false);
        var cvWithSkill = new CvData(1L, 42L, 1, "BUILDER", json.readTree("{}"),
                List.of(new CvSkill(1L, "Java")), 0, 0);
        var skillOnly = engine.compare(cvWithSkill, evidence,
                new JobData(9L, 1, "Role", "", "", "", 0, List.of(1L), List.of()));
        assertThat(skillOnly.skillScore()).isEqualTo(100.0);
        assertThat(skillOnly.experienceScore()).isNull();
        assertThat(skillOnly.overallScore()).isEqualTo(100.0);

        var cvExperience = new CvData(1L, 42L, 1, "UPLOAD", json.readTree("{}"), List.of(), 6, 0);
        var experienceOnly = engine.compare(cvExperience,
                new Extraction(null, null, null, List.of(), List.of(), true),
                new JobData(9L, 1, "Role", "", "", "", 12, List.of(), List.of()));
        assertThat(experienceOnly.skillScore()).isNull();
        assertThat(experienceOnly.experienceScore()).isEqualTo(50.0);
        assertThat(experienceOnly.overallScore()).isEqualTo(50.0);

        var uploadedWithoutMonths = new CvData(1L, 42L, 1, "UPLOAD", json.readTree("{}"), List.of(), 0, 0);
        var unavailable = engine.compare(uploadedWithoutMonths,
                new Extraction(null, null, null, List.of(), List.of(), true),
                new JobData(9L, 1, "Role", "", "", "", 0, List.of(), List.of()));
        assertThat(unavailable.overallScore()).isNull();

        var incomplete = engine.compare(uploadedWithoutMonths,
                new Extraction(null, null, null, List.of(), List.of(), true),
                new JobData(9L, 1, "Role", "", "", "", 12, List.of(1L), List.of()));
        assertThat(incomplete.skillScore()).isEqualTo(0.0);
        assertThat(incomplete.experienceScore()).isNull();
        assertThat(incomplete.overallScore()).isEqualTo(0.0);
    }
    @Test void imageOnlyPdfRequiresOcrInsteadOfPretendingItWasParsed() throws Exception {
        try(var document=new PDDocument();var output=new ByteArrayOutputStream()) {
            document.addPage(new PDPage()); document.save(output);
            CvData cv=new CvData(1L,42L,1,"UPLOAD",json.readTree("{}"),List.of(),0,0);
            assertThatThrownBy(() -> new CvExtractor().extract(cv,output.toByteArray(),List.of())).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(422));
        }
    }
    @Test void practiceScoreIsBoundedAndQuestionBankIsFinite() {
        var engine=new InterviewEngine();
        var questions=engine.questions(new JobData(9L,1,"Java","INTERN","INTERNSHIP","HCM",0,List.of(1L),List.of()),List.of(new Skill(1L,"Java",List.of())),InterviewType.MIXED,Difficulty.INTERN,6);
        assertThat(questions).hasSize(6);
        assertThat(questions.stream().map(Question::text).distinct().count()).isEqualTo(6);
        assertThat(engine.practiceScore(questions.get(0),"Em chưa biết")).isBetween(0d,100d);
    }
    @Test void emptyBuilderSectionsAreNotMistakenForCompletedContent() throws Exception {
        CvData cv=new CvData(1L,42L,1,"BUILDER",json.readTree("{\"education\":[],\"projects\":[]}"),List.of(),0,0);
        assertThat(new CvExtractor().extract(cv,null,List.of()).sections()).isEmpty();
        var questions=new InterviewEngine().questions(new JobData(9L,1,"Role","INTERN","FULL_TIME","HCM",0,List.of(),List.of()),List.of(),InterviewType.TECHNICAL,Difficulty.JUNIOR,8);
        assertThat(questions.stream().map(Question::text).distinct().count()).isEqualTo(8);
    }
}
