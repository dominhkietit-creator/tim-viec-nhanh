package com.timviecnhanh.ai.api;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class Contracts {
    private Contracts() {}
    public record ApiResponse<T>(boolean success,String code,String message,T data) {
        public static <T> ApiResponse<T> ok(T data) { return new ApiResponse<>(true,"SUCCESS","Thành công",data); }
        public static ApiResponse<Void> error(String code,String message) { return new ApiResponse<>(false,code,message,null); }
    }
    public record PageView<T>(List<T> content,int number,int size,long totalElements,int totalPages) {}
    public record Skill(Long id,String name,List<String> aliases) {}
    public record CvSkill(Long skillId,String skillName) {}
    public record CvData(Long id,Long candidateId,int version,String sourceType,JsonNode structuredContent,
                         List<CvSkill> skills,int totalExperienceMonths,int projectCount) {}
    public record JobData(Long jobId,Integer version,String title,String level,String workType,String location,
                          Integer minExperienceMonths,List<Long> requiredSkillIds,List<Long> preferredSkillIds,
                          String minEducation) {
        public JobData(Long jobId,Integer version,String title,String level,String workType,String location,
                       Integer minExperienceMonths,List<Long> requiredSkillIds,List<Long> preferredSkillIds) {
            this(jobId,version,title,level,workType,location,minExperienceMonths,requiredSkillIds,preferredSkillIds,null);
        }
    }
    public record Preferences(String educationLevel,String desiredPosition,String desiredLocation,String desiredWorkType) {}
    public record Criterion(String key,int weight,Double score,String explanation) {}
    public record SmartMatch(Long matchId,String algorithm,Double overallScore,int evaluatedWeight,
                             int declaredProjects,List<Criterion> criteria) {}
    public record Quota(Integer maxMatchResults,Integer monthlyAiInterviews,Integer aiCreditsRemaining,
                        String planCode,String planName,boolean activePaidPlan) {
        public Quota(Integer maxMatchResults,Integer monthlyAiInterviews,Integer aiCreditsRemaining) {
            this(maxMatchResults,monthlyAiInterviews,aiCreditsRemaining,null,null,false);
        }
    }
    public record UsageAllowance(long remaining,int limit,Instant resetsAt) {}
    public record MyAiAllowance(String planName,boolean paid,UsageAllowance requests,UsageAllowance interviews) {}
    public record LiveToken(String token,String model) {}
    public record ChatInput(boolean negotiation,@NotBlank @Size(max=12000) String context) {}
    public record ChatReply(String text,String engine) {}
    public record RecruiterJobAnalysisInput(
            @NotBlank @Size(max=300) String title,
            @Size(max=200) String level,
            @Size(max=200) String location,
            @Size(max=12000) String description,
            @Size(max=12000) String requirements,
            @Size(max=6000) String benefits,
            @Size(max=100) String workType,
            List<Long> skillIds) {}
    public record RecruiterSkillLabel(Long id, String name, boolean required) {}
    public record RecruiterJobAnalysis(
            List<String> suggestions,
            List<String> riskWarnings,
            List<RecruiterSkillLabel> extractedSkills,
            String summary,
            String engine,
            boolean aiGenerated) {}
    public record RecruiterInterviewInput(
            @NotBlank @Size(max=300) String title,
            @Size(max=200) String level,
            @Size(max=12000) String description,
            @Size(max=12000) String requirements,
            List<Long> skillIds,
            @Min(3) @Max(10) Integer questionCount) {}
    public record RecruiterInterviewQuestion(String text, String category, List<String> evidenceFrom) {}
    public record RecruiterInterviewQuestions(List<RecruiterInterviewQuestion> questions, String engine) {}
    public record Coaching(String feedback,List<String> suggestions,String suggestedAnswer) {}
    public record Generation(Coaching coaching,String engine,int promptTokens,int completionTokens,String followUpQuestion,String closingSummary) {
        public Generation(Coaching coaching,String engine,int promptTokens,int completionTokens) {
            this(coaching,engine,promptTokens,completionTokens,null,null);
        }
    }
    public record Extraction(String fullName,String email,String phone,List<Skill> skills,List<String> sections,boolean needsReview) {}
    public record AnalysisView(Long id,Long cvId,int cvVersion,String engine,Extraction extraction,
                               Coaching coaching,Instant createdAt) {}
    public record MatchView(Long id,Long cvId,int cvVersion,Long jobId,int jobVersion,String jobTitle,
                            Double overallScore,Double skillScore,Double experienceScore,
                            List<Long> matchedSkills,List<Long> missingSkills,String explanation,
                            String algorithm,Instant computedAt) {}
    public record MatchFeedback(@NotNull Boolean helpful,@Size(max=500) String note) {}
    public record SkillLabel(Long id, String name) {}
    public record SkillGapView(Long matchId, Long cvId, Long jobId,
                               List<SkillLabel> matchedRequired, List<SkillLabel> missingRequired,
                               List<SkillLabel> matchedPreferred, List<SkillLabel> missingPreferred,
                               Integer experienceGapMonths, String guidance) {}
    public enum InterviewType { TECHNICAL, BEHAVIORAL, MIXED }
    public enum Difficulty { INTERN, FRESHER, JUNIOR }
    public enum SessionStatus { IN_PROGRESS, COMPLETED, ABANDONED }
    public record StartInterview(@NotNull @Positive Long cvId,@NotNull @Positive Long jobId,
                                 @NotNull InterviewType interviewType,@NotNull Difficulty difficulty,
                                 @Min(3) @Max(8) Integer questionCount) {}
    public record Answer(@Positive int turnOrder,@NotBlank @Size(max=8000) String answer) {}
    public record Question(int turn,String category,String text,List<String> keywords,String guidance) {}
    public record MessageView(int turnOrder,String category,String aiQuestion,String candidateAnswer,
                              Double score,Coaching coaching) {}
    public record SessionView(Long id,Long cvId,int cvVersion,Long jobId,int jobVersion,String targetRole,
                              InterviewType interviewType,Difficulty difficulty,SessionStatus status,
                              String engine,int questionCount,int answeredCount,Double overallScore,
                              String summaryFeedback,List<MessageView> messages,Instant startedAt,Instant completedAt) {}
    public record UsageView(Long id,Long userId,String featureType,String modelName,int promptTokens,
                            int completionTokens,BigDecimal estimatedCostUsd,String status,String errorCode,Instant createdAt) {}
    public record UsageTotals(long calls,long promptTokens,long completionTokens,BigDecimal estimatedCostUsd) {}
}
