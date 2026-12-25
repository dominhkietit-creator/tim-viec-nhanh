package com.timviecnhanh.cv;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.cv.service.PdfService;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.cos.COSNumber;
import org.apache.pdfbox.contentstream.operator.Operator;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.pdfbox.text.TextPosition;
import org.apache.pdfbox.pdfparser.PDFStreamParser;
import org.junit.jupiter.api.*;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.ByteArrayOutputStream;
import java.nio.file.*;
import java.util.List;
import java.util.ArrayList;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import static org.assertj.core.api.Assertions.*;

class PdfServiceTest {
    private record PositionedLine(String text,List<TextPosition> positions) {}
    private static class PositionedTextStripper extends PDFTextStripper {
        private final List<PositionedLine> lines=new ArrayList<>();
        private PositionedTextStripper() throws java.io.IOException {}
        @Override protected void writeString(String text,List<TextPosition> positions) {
            lines.add(new PositionedLine(text,List.copyOf(positions)));
        }
    }
    private final PdfService service=new PdfService(
            Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf"))
                    ? "C:/Windows/Fonts/arial.ttf" : "");
    private byte[] jpegPortrait() throws Exception {
        BufferedImage image=new BufferedImage(40,80,BufferedImage.TYPE_INT_RGB);
        try(var out=new ByteArrayOutputStream()) {
            ImageIO.write(image,"jpeg",out);
            return out.toByteArray();
        }
    }
    private long imageCount(PDDocument doc) throws Exception {
        long count=0;
        for(PDPage page:doc.getPages()) {
            for(var name:page.getResources().getXObjectNames()) {
                if(page.getResources().getXObject(name) instanceof PDImageXObject) count++;
            }
        }
        return count;
    }
    private float[] headerRule(PDPage page) throws Exception {
        PDFStreamParser parser=new PDFStreamParser(page);
        var tokens=parser.parse();
        for(int i=4;i<tokens.size();i++) {
            if(tokens.get(i) instanceof Operator operator && "re".equals(operator.getName())
                    && tokens.get(i-4) instanceof COSNumber x
                    && tokens.get(i-3) instanceof COSNumber y
                    && tokens.get(i-2) instanceof COSNumber width
                    && tokens.get(i-1) instanceof COSNumber height
                    && width.floatValue()>500 && height.floatValue()>2 && height.floatValue()<4) {
                return new float[]{x.floatValue(),y.floatValue(),width.floatValue(),height.floatValue()};
            }
        }
        throw new AssertionError("CV header rule was not found in the PDF content stream");
    }
    private float textBottomFromTop(PDDocument doc,String marker) throws Exception {
        PositionedTextStripper stripper=new PositionedTextStripper();
        stripper.getText(doc);
        for(PositionedLine line:stripper.lines) {
            if(line.text().contains(marker)) {
                return (float)line.positions().stream()
                        .mapToDouble(position->position.getYDirAdj()+position.getHeightDir())
                        .max().orElseThrow();
            }
        }
        throw new AssertionError("Text marker was not found in the PDF: "+marker);
    }
    private float firstPortraitBottom(PDPage page) throws Exception {
        PDFStreamParser parser=new PDFStreamParser(page);
        var tokens=parser.parse();
        for(int i=0;i<tokens.size();i++) {
            if(tokens.get(i) instanceof Operator operator && "cm".equals(operator.getName())
                    && i+1<tokens.size() && tokens.get(i+1) instanceof COSName) {
                return ((COSNumber)tokens.get(i-1)).floatValue();
            }
        }
        throw new AssertionError("CV portrait placement was not found in the PDF content stream");
    }
    @Test void validatesContentInsteadOfTrustingFilename() throws Exception {
        assertThatThrownBy(() -> service.validate(new MockMultipartFile("file","cv.pdf","application/pdf","not a PDF".getBytes())))
            .isInstanceOf(ResponseStatusException.class);
        try(var doc=new PDDocument();var out=new ByteArrayOutputStream()) {
            doc.addPage(new PDPage()); doc.save(out);
            assertThat(service.validate(new MockMultipartFile("file","untrusted-name","application/octet-stream",out.toByteArray()))).startsWith((byte)'%',(byte)'P',(byte)'D',(byte)'F');
        }
    }
    @Test void rejectsActivePdfContent() throws Exception {
        try(var doc=new PDDocument();var out=new ByteArrayOutputStream()) {
            doc.addPage(new PDPage()); doc.getDocumentCatalog().getCOSObject().setString("JS","app.alert('test')"); doc.save(out);
            assertThatThrownBy(() -> service.validate(new MockMultipartFile("file","cv.pdf","application/pdf",out.toByteArray())))
                .isInstanceOf(ResponseStatusException.class);
        }
    }
    @Test void exportsVietnameseTextWithEmbeddedFont() throws Exception {
        Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf")) || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")) || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
        byte[] bytes=service.render("Tên CV nội bộ",new ObjectMapper().readTree(
                "{\"personal\":{\"fullName\":\"Nguyễn Văn A\"},\"summary\":\"Lập trình viên Java\"}"),
                List.of("Java"),"#329DD2");
        try(var doc=Loader.loadPDF(bytes)) {
            assertThat(new PDFTextStripper().getText(doc)).contains("Nguyễn Văn A","Lập trình viên Java");
            assertThat(new PDFTextStripper().getText(doc)).doesNotContain("Tên CV nội bộ");
        }
    }

    @Test void paginatesLongCvWithoutBlankPages() throws Exception {
        Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf")) || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")) || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
        var content = new ObjectMapper().readTree(
                "{\"personal\":{\"fullName\":\"Nguyễn Văn A\",\"summary\":\"Mô tả tiếng Việt\"},\"experience\":[" +
                java.util.stream.IntStream.range(0, 60)
                        .mapToObj(i -> "{\"detail\":\"Dòng kinh nghiệm số " + i + "\"}")
                        .collect(java.util.stream.Collectors.joining(",")) + "]}");
        byte[] bytes=service.renderWithPortrait("CV Nguyễn Văn A",content,List.of("Java"),"#329DD2",jpegPortrait());
        try(var doc=Loader.loadPDF(bytes)) {
            assertThat(doc.getNumberOfPages()).isGreaterThanOrEqualTo(2);
            assertThat(imageCount(doc)).isEqualTo(1);
            var stripper=new PDFTextStripper();
            for(int page=1;page<=doc.getNumberOfPages();page++) {
                stripper.setStartPage(page);
                stripper.setEndPage(page);
                assertThat(stripper.getText(doc).strip()).isNotBlank();
            }
        }
    }

    @Test void embedsVisiblePortraitAndSkipsHiddenPortraitWithoutAddingBlankPage() throws Exception {
        Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf")) || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")) || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
        var visible=new ObjectMapper().readTree("""
                {"personal":{"fullName":"PORTRAIT-NAME"},"design":{"layoutOptions":{"showAvatar":true}}}
                """);
        byte[] visiblePdf=service.renderWithPortrait("CV portrait",visible,List.of(),"#329DD2",jpegPortrait());
        try(var doc=Loader.loadPDF(visiblePdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
            assertThat(imageCount(doc)).isEqualTo(1);
            assertThat(new PDFTextStripper().getText(doc)).contains("PORTRAIT-NAME");
        }

        var hidden=new ObjectMapper().readTree("""
                {"personal":{"fullName":"HIDDEN-PORTRAIT-NAME"},"design":{"layoutOptions":{"showAvatar":false}}}
                """);
        byte[] hiddenPdf=service.renderWithPortrait("CV without portrait",hidden,List.of(),"#329DD2",jpegPortrait());
        try(var doc=Loader.loadPDF(hiddenPdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
            assertThat(imageCount(doc)).isZero();
            assertThat(new PDFTextStripper().getText(doc)).contains("HIDDEN-PORTRAIT-NAME");
        }
    }

    @Test void laysOutLongVietnameseHeaderAndEmailAbovePortraitAndRule() throws Exception {
        Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf"))
                || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
                || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
        String name="Nguyễn Thị Minh Châu, Chuyên viên phân tích dữ liệu cấp cao";
        String email="minhchau.verylongprofessionaladdress.for.cv.layout.validation@example.test";
        var content=new ObjectMapper().readTree("""
                {"personal":{"fullName":"Nguyễn Thị Minh Châu, Chuyên viên phân tích dữ liệu cấp cao",
                             "jobTitle":"Senior Data Analyst","email":"minhchau.verylongprofessionaladdress.for.cv.layout.validation@example.test",
                             "phone":"+84 912 345 678","location":"Ho Chi Minh City"},
                 "summary":"BODY-START-MARKER",
                 "design":{"fontSize":24,"layoutOptions":{"showAvatar":true}}}
                """);
        byte[] pdf=service.renderWithPortrait("CV mẫu 01 - internal management title",content,List.of(),"#329DD2",jpegPortrait());
        try(var doc=Loader.loadPDF(pdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
            assertThat(imageCount(doc)).isEqualTo(1);
            String text=new PDFTextStripper().getText(doc);
            String normalized=text.replaceAll("\\s+","");
            assertThat(normalized).contains(name.replaceAll("\\s+",""),email);
            assertThat(text).contains("Senior Data Analyst","BODY-START-MARKER");
            assertThat(text).doesNotContain("CV mẫu 01","internal management title");

            float[] rule=headerRule(doc.getPage(0));
            float portraitBottom=firstPortraitBottom(doc.getPage(0));
            assertThat(rule[1]+rule[3]).isLessThan(portraitBottom);
            float ruleTopFromPageTop=PDRectangle.A4.getHeight()-rule[1]-rule[3];
            assertThat(ruleTopFromPageTop-textBottomFromTop(doc,"Ho Chi Minh City")).isGreaterThan(5);
        }
    }

    @Test void usesFullWidthWithoutPortraitAndDoesNotRenderHiddenPersonalData() throws Exception {
        Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf"))
                || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
                || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
        var mapper=new ObjectMapper();
        var noPortrait=mapper.readTree("""
                {"personal":{"fullName":"SHORT-CV-CANDIDATE","jobTitle":"Product Designer","email":"designer@example.test"},
                 "summary":"SHORT-CV-BODY"}
                """);
        byte[] shortPdf=service.render("CV mẫu 01",noPortrait,List.of(),"#329DD2");
        try(var doc=Loader.loadPDF(shortPdf)) {
            assertThat(doc.getNumberOfPages()).isEqualTo(1);
            assertThat(imageCount(doc)).isZero();
            assertThat(new PDFTextStripper().getText(doc))
                    .contains("SHORT-CV-CANDIDATE","Product Designer","designer@example.test","SHORT-CV-BODY")
                    .doesNotContain("CV mẫu 01");
        }

        var hidden=mapper.readTree("""
                {"personal":{"fullName":"HIDDEN-HEADER-NAME","jobTitle":"HIDDEN-ROLE",
                             "email":"hidden@example.test","phone":"0900000000","location":"HIDDEN-LOCATION"},
                 "experience":[{"role":"VISIBLE-BODY"}],"design":{"hiddenSections":["personal"]}}
                """);
        byte[] hiddenPdf=service.renderWithPortrait("CV mẫu 01",hidden,List.of(),"#329DD2",jpegPortrait());
        try(var doc=Loader.loadPDF(hiddenPdf)) {
            String text=new PDFTextStripper().getText(doc);
            assertThat(imageCount(doc)).isZero();
            assertThat(text).contains("VISIBLE-BODY")
                    .doesNotContain("HIDDEN-HEADER-NAME","HIDDEN-ROLE","hidden@example.test",
                            "0900000000","HIDDEN-LOCATION","CV mẫu 01");
        }
    }

        @Test void hidesMarkedSectionsAndUsesConfiguredSectionOrder() throws Exception {
            Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf")) || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")) || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
            var content=new ObjectMapper().readTree("""
                    {
                      "personal":{"fullName":"Ứng viên QA","title":"Backend"},
                      "experience":[{"role":"Senior","company":"Công ty A","detail":"EXPERIENCE-MARKER"}],
                      "certifications":[{"name":"CERT-MARKER"}],
                      "projects":[{"name":"PROJECT-MARKER"}],
                      "sections":[
                        {"id":"experience","type":"experience","order":10,"visible":true},
                        {"id":"projects","type":"projects","order":20,"visible":true},
                        {"id":"certifications","type":"certifications","order":30,"visible":false}
                      ],
                      "design":{"sectionOrder":["projects","experience"],"hiddenSections":["certifications"]}
                    }
                    """);
            byte[] bytes=service.render("CV QA",content,List.of(),"#329DD2");
            try(var doc=Loader.loadPDF(bytes)) {
                String text=new PDFTextStripper().getText(doc);
                assertThat(text).contains("PROJECT-MARKER","EXPERIENCE-MARKER");
                assertThat(text).doesNotContain("CERT-MARKER");
                assertThat(text.indexOf("PROJECT-MARKER")).isLessThan(text.indexOf("EXPERIENCE-MARKER"));
            }
        }

        @Test void supportsLegacyEnabledAndPrioritizesAnyFalseVisibility() throws Exception {
            Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf")) || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")) || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
            var content=new ObjectMapper().readTree("""
                    {
                      "personal":{"fullName":"Ứng viên QA"},
                      "experience":[{"role":"LEGACY-EXPERIENCE"}],
                      "projects":[{"name":"CONFLICT-PROJECT"}],
                      "custom":[
                        {"heading":"VISIBLE-CUSTOM","items":[
                          {"name":"VISIBLE-NESTED"},
                          {"name":"HIDDEN-NESTED","enabled":false}
                        ]}
                      ],
                      "sections":[
                        {"id":"experience","type":"experience","order":10,"enabled":false},
                        {"id":"projects","type":"projects","order":20,"visible":true,"enabled":false},
                        {"id":"custom","type":"custom","order":30,"visible":true}
                      ],
                      "design":{"sectionOrder":["custom","projects","experience"]}
                    }
                    """);
            byte[] bytes=service.render("CV QA",content,List.of(),"#329DD2");
            try(var doc=Loader.loadPDF(bytes)) {
                String text=new PDFTextStripper().getText(doc);
                assertThat(text).contains("VISIBLE-CUSTOM","VISIBLE-NESTED");
                assertThat(text).doesNotContain("LEGACY-EXPERIENCE","CONFLICT-PROJECT","HIDDEN-NESTED");
            }
        }

        @Test void rendersEverySupportedSectionAndNestedCustomItems() throws Exception {
            Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf")) || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")) || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
            var content=new ObjectMapper().readTree("""
                    {
                      "personal":{"fullName":"PERSONAL-MARKER","email":"email@example.test","website":"https://example.test/very-long-profile-url"},
                      "summary":"SUMMARY-MARKER",
                      "experience":[{"role":"EXPERIENCE-MARKER"}],
                      "education":[{"school":"EDUCATION-MARKER"}],
                      "skills":[{"group":"Skills","items":["SKILL-MARKER"]}],
                      "projects":[{"name":"PROJECT-MARKER"}],
                      "awards":[{"name":"AWARD-MARKER"}],
                      "certifications":[{"name":"CERTIFICATION-MARKER"}],
                      "languages":[{"language":"LANGUAGE-MARKER"}],
                      "activities":[{"role":"ACTIVITY-MARKER"}],
                      "references":[{"name":"REFERENCE-MARKER"}],
                      "custom":[{"heading":"CUSTOM-MARKER","items":[{"name":"CUSTOM-NESTED-MARKER"}]}]
                    }
                    """);
            byte[] bytes=service.render("CV QA",content,List.of(),"#329DD2");
            try(var doc=Loader.loadPDF(bytes)) {
                String text=new PDFTextStripper().getText(doc);
                assertThat(text).contains("PERSONAL-MARKER","SUMMARY-MARKER","EXPERIENCE-MARKER",
                        "EDUCATION-MARKER","SKILL-MARKER","PROJECT-MARKER","AWARD-MARKER",
                        "CERTIFICATION-MARKER","LANGUAGE-MARKER","ACTIVITY-MARKER",
                        "REFERENCE-MARKER","CUSTOM-MARKER","CUSTOM-NESTED-MARKER");
            }
        }

        @Test void keepsPersonalFirstAndDoesNotAddHiddenSkillNames() throws Exception {
            Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf")) || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")) || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
            var content=new ObjectMapper().readTree("""
                    {
                      "personal":{"fullName":"PERSONAL-FIRST","email":"personal@example.test"},
                      "experience":[{"role":"EXPERIENCE-AFTER-PERSONAL"}],
                      "skills":[{"group":"Skills","items":["VISIBLE-SKILL"]}],
                      "sections":[
                        {"id":"skills","type":"skills","order":10,"visible":false}
                      ],
                      "design":{"sectionOrder":["experience"],"hiddenSections":["skills"]}
                    }
                    """);
            byte[] bytes=service.render("CV QA",content,List.of("HIDDEN-SKILL-NAME"),"#329DD2");
            try(var doc=Loader.loadPDF(bytes)) {
                String text=new PDFTextStripper().getText(doc);
                assertThat(text).contains("PERSONAL-FIRST","EXPERIENCE-AFTER-PERSONAL");
                assertThat(text).doesNotContain("HIDDEN-SKILL-NAME","VISIBLE-SKILL");
                assertThat(text.indexOf("PERSONAL-FIRST"))
                        .isLessThan(text.indexOf("EXPERIENCE-AFTER-PERSONAL"));
            }
        }

        @Test void keepsHiddenPersonalOutOfPdf() throws Exception {
            Assumptions.assumeTrue(Files.isRegularFile(Path.of("C:/Windows/Fonts/arial.ttf")) || Files.isRegularFile(Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")) || Files.isRegularFile(Path.of("/Library/Fonts/Arial.ttf")));
            var content=new ObjectMapper().readTree("""
                    {
                      "personal":{"fullName":"HIDDEN-PERSONAL-MARKER","email":"hidden@example.test"},
                      "experience":[{"role":"VISIBLE-EXPERIENCE"}],
                      "design":{"hiddenSections":["personal"]}
                    }
                    """);
            byte[] bytes=service.render("CV QA",content,List.of(),"#329DD2");
            try(var doc=Loader.loadPDF(bytes)) {
                String text=new PDFTextStripper().getText(doc);
                assertThat(text).contains("VISIBLE-EXPERIENCE");
                assertThat(text).doesNotContain("HIDDEN-PERSONAL-MARKER","hidden@example.test");
            }
        }
}
