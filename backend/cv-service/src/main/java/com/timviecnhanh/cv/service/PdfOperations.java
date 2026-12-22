package com.timviecnhanh.cv.service;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.web.multipart.MultipartFile;
import java.util.List;

public interface PdfOperations {
    byte[] validate(MultipartFile file);
    byte[] render(String title, JsonNode content, List<String> skills, String accent);
}
