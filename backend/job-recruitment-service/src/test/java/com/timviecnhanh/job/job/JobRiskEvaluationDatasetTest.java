package com.timviecnhanh.job.job;

import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.risk.JobRiskAssessment;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import com.timviecnhanh.job.job.risk.rules.*;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import com.timviecnhanh.job.job.repository.JobRepository;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class JobRiskEvaluationDatasetTest {
    @Test void oneVsRestAndBinaryWarningMetricsUseCorrectRowsAndColumns() {
        int[][] holdout = {{22, 0, 0}, {18, 3, 0}, {0, 1, 6}};

        assertThat(oneVsRestFalsePositives(holdout)).containsExactly(18, 1, 0);
        assertThat(oneVsRestFalseNegatives(holdout)).containsExactly(0, 18, 1);
        assertThat(binaryWarningCounts(holdout)).containsExactly(10, 0, 22, 18);
        assertThat(binaryWarningMetrics(holdout)).containsExactly(1.0, 0.357, 0.526);
    }

    private JobRiskEvaluator evaluator() {
        return new JobRiskEvaluator(List.of(
                new UnverifiedCompanyRiskRule(),
                new MissingTaxCodeRiskRule(),
                new MissingVerificationLinkRiskRule(),
                new FeeRequestKeywordRiskRule(),
                new CredentialRequestRiskRule(),
                new PersonalEmailContactRiskRule(),
                new UnusualInternSalaryRiskRule(),
                new MultipleOpenReportsRiskRule(),
                new SuspiciousSchemeRiskRule(),
                new RecruitmentChainRiskRule(),
                new JobDescriptionQualityRiskRule()
        ),Mockito.mock(JobReportRepository.class),Mockito.mock(JobRepository.class));
    }

    @Test void syntheticVietnameseEvaluationDatasetHas120CasesAndExpectedLevels() throws Exception {
        int train=0,holdout=0,failed=0;
        int trainFailed=0,holdoutFailed=0;
        int[][] trainMatrix=new int[3][3];
        int[][] holdoutMatrix=new int[3][3];
        JobRiskEvaluator evaluator=evaluator();
        try(var stream=getClass().getResourceAsStream("/job_risk_evaluation_120.csv")) {
            assertThat(stream).isNotNull();
            var reader=new BufferedReader(new InputStreamReader(stream,StandardCharsets.UTF_8));
            reader.readLine();
            String line;
            int sourceLine=1;
            while((line=reader.readLine())!=null) {
                sourceLine++;
                if(line.isBlank()) continue;
                String[] columns=line.split("\\|",-1);
                String split=columns[0];
                JobLevel level=JobLevel.valueOf(columns[1]);
                Integer salary=Integer.parseInt(columns[2]);
                RiskLevel expected=RiskLevel.valueOf(columns[3]);
                String description=columns[4];
                Company company=CompanyForText(description);
                Job job=Job.builder().title(description.length()>80?description.substring(0,80):description)
                        .description(description).requirements("Yêu cầu nghề nghiệp cơ bản")
                        .level(level).salaryMax(salary).company(company).build();
                String reportText=description.toLowerCase();
                long reports=(reportText.contains("hai báo cáo") || reportText.contains("báo cáo người dùng"))?2:0;
                JobRiskAssessment result=evaluator.evaluate(new JobRiskContext(job,company,reports));
                int[][] matrix="train".equals(split)?trainMatrix:holdoutMatrix;
                matrix[levelIndex(expected)][levelIndex(result.riskLevel())]++;
                if(result.riskLevel()!=expected) {
                    failed++;
                    if("train".equals(split)) trainFailed++; else holdoutFailed++;
                    System.out.println("RISK_MISMATCH caseId=R120-L"+String.format(java.util.Locale.ROOT,"%03d",sourceLine)
                            +" split="+split+" expected="+expected
                            +" actual="+result.riskLevel()+" details="+result.riskDetails()
                            +" text="+description);
                }
                if("train".equals(split)) train++;
                else holdout++;
            }
        }
        assertThat(train).isEqualTo(70);
        assertThat(holdout).isEqualTo(50);
        assertThat(train+holdout).isEqualTo(120);
        assertThat(java.util.Arrays.deepToString(trainMatrix))
                .isEqualTo("[[45, 0, 0], [17, 2, 0], [0, 0, 6]]");
        assertThat(java.util.Arrays.deepToString(holdoutMatrix))
                .isEqualTo("[[22, 0, 0], [18, 3, 0], [0, 1, 6]]");
        System.out.println("RISK_DATASET cases=120 train="+train+" holdout="+holdout
                +" mismatch="+failed+" trainMismatch="+trainFailed+" holdoutMismatch="+holdoutFailed);
        System.out.println("RISK_METRICS train="+metrics(trainMatrix));
        System.out.println("RISK_METRICS holdout="+metrics(holdoutMatrix));
        System.out.println("RISK_BINARY_WARNING train="+warningMetrics(trainMatrix));
        System.out.println("RISK_BINARY_WARNING holdout="+warningMetrics(holdoutMatrix));
    }

    private int levelIndex(RiskLevel level) {
        return switch(level) {
            case LOW -> 0;
            case NEEDS_VERIFICATION -> 1;
            case HIGH_CAUTION -> 2;
        };
    }

    private String metrics(int[][] matrix) {
        double f1Sum=0;
        StringBuilder values=new StringBuilder();
        for(int i=0;i<3;i++) {
            int tp=matrix[i][i];
            int fp=0,fn=0;
            for(int j=0;j<3;j++) {
                if(j!=i) fn+=matrix[i][j];
                if(j!=i) fp+=matrix[j][i];
            }
            double precision=tp+fp==0?0:(double)tp/(tp+fp);
            double recall=tp+fn==0?0:(double)tp/(tp+fn);
            double f1=precision+recall==0?0:2*precision*recall/(precision+recall);
            f1Sum+=f1;
            values.append(i).append(":P=").append(String.format(java.util.Locale.ROOT,"%.3f",precision))
                    .append(",R=").append(String.format(java.util.Locale.ROOT,"%.3f",recall))
                    .append(",F1=").append(String.format(java.util.Locale.ROOT,"%.3f",f1)).append("; ");
        }
        int correct=matrix[0][0]+matrix[1][1]+matrix[2][2];
        int total=0;
        for(int[] row:matrix) for(int value:row) total+=value;
        return "matrix="+java.util.Arrays.deepToString(matrix)
                +" accuracy="+String.format(java.util.Locale.ROOT,"%.3f",(double)correct/total)
                +" macroF1="+String.format(java.util.Locale.ROOT,"%.3f",f1Sum/3)
                +" "+values;
    }

    private String warningMetrics(int[][] matrix) {
        int[] counts=binaryWarningCounts(matrix);
        double[] values=binaryWarningMetrics(matrix);
        int tp=counts[0],fp=counts[1],tn=counts[2],fn=counts[3];
        return "tn="+tn+" fp="+fp+" fn="+fn+" tp="+tp
                +" precision="+String.format(java.util.Locale.ROOT,"%.3f",values[0])
                +" recall="+String.format(java.util.Locale.ROOT,"%.3f",values[1])
                +" f1="+String.format(java.util.Locale.ROOT,"%.3f",values[2]);
    }

    private int[] oneVsRestFalsePositives(int[][] matrix) {
        int[] result=new int[matrix.length];
        for(int predicted=0;predicted<matrix.length;predicted++)
            for(int actual=0;actual<matrix.length;actual++)
                if(actual!=predicted) result[predicted]+=matrix[actual][predicted];
        return result;
    }

    private int[] oneVsRestFalseNegatives(int[][] matrix) {
        int[] result=new int[matrix.length];
        for(int actual=0;actual<matrix.length;actual++)
            for(int predicted=0;predicted<matrix.length;predicted++)
                if(actual!=predicted) result[actual]+=matrix[actual][predicted];
        return result;
    }

    private int[] binaryWarningCounts(int[][] matrix) {
        int tp=matrix[1][1]+matrix[1][2]+matrix[2][1]+matrix[2][2];
        int fp=matrix[0][1]+matrix[0][2];
        int tn=matrix[0][0];
        int fn=matrix[1][0]+matrix[2][0];
        return new int[] {tp,fp,tn,fn};
    }

    private double[] binaryWarningMetrics(int[][] matrix) {
        int[] counts=binaryWarningCounts(matrix);
        int tp=counts[0],fp=counts[1],fn=counts[3];
        double precision=tp+fp==0?0:(double)tp/(tp+fp);
        double recall=tp+fn==0?0:(double)tp/(tp+fn);
        double f1=precision+recall==0?0:2*precision*recall/(precision+recall);
        return new double[] {round3(precision),round3(recall),round3(f1)};
    }

    private double round3(double value) { return Math.round(value*1000)/1000.0; }

    private Company CompanyForText(String description) {
        String text=description.toLowerCase();
        boolean unverified=text.contains("chưa xác minh") || text.contains("doanh nghiệp chưa") || text.contains("công ty nhỏ");
        boolean noTax=text.contains("thiếu mã số thuế") || text.contains("thiếu mst");
        boolean noWebsite=text.contains("không có website") || text.contains("thiếu website");
        return Company.builder()
                .verificationStatus(unverified?VerificationStatus.UNVERIFIED:VerificationStatus.VERIFIED)
                .taxCode(noTax?null:"0312345678")
                .website(noWebsite?null:"https://example.test")
                .build();
    }
}
