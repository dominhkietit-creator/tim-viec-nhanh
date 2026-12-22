package com.timviecnhanh.cv;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.cv.service.PdfService;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.*;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.ByteArrayOutputStream;
import java.nio.file.*;
import java.util.List;
import static org.assertj.core.api.Assertions.*;

class PdfServiceTest {
    private final PdfService service=new PdfService("");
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
        byte[] bytes=service.render("CV Nguyễn Văn A",new ObjectMapper().readTree("{\"summary\":\"Lập trình viên Java\"}"),List.of("Java"),"#329DD2");
        try(var doc=Loader.loadPDF(bytes)) {
            assertThat(new PDFTextStripper().getText(doc)).contains("Nguyễn Văn A","Lập trình viên Java");
        }
    }
}
