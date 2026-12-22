package com.timviecnhanh.cv.service;

import com.fasterxml.jackson.databind.*;
import com.timviecnhanh.cv.api.Contracts.*;
import com.timviecnhanh.cv.domain.CvTemplate;
import com.timviecnhanh.cv.repository.TemplateRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;

@Service @RequiredArgsConstructor
public class TemplateService {
    private final TemplateRepository templates;
    private final ExternalServices external;
    private final ObjectMapper json;
    @Transactional(readOnly=true)
    public List<TemplateView> list(boolean admin) {
        return (admin?templates.findAll():templates.findByActiveTrueOrderById()).stream().map(this::view).toList();
    }
    public CvTemplate requireAllowed(Long id,Long userId) {
        if(id==null) return null;
        CvTemplate template=templates.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy mẫu CV"));
        if(!template.isActive()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Mẫu CV đã ngừng sử dụng");
        if(template.isPremium()) external.requirePremium(userId);
        return template;
    }
    @Transactional
    public TemplateView save(Long id,TemplateInput input) {
        if(!input.layoutConfig().isObject() || input.layoutConfig().toString().length()>10000 || !input.layoutConfig().path("accent").asText("").matches("#[a-fA-F0-9]{6}")
            || !Set.of("single","two-column","banner").contains(input.layoutConfig().path("layout").asText(""))
            || !Set.of("sans","serif").contains(input.layoutConfig().path("font").asText("")))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"layoutConfig cần accent (#RRGGBB), font (sans/serif), layout (single/two-column/banner)");
        CvTemplate t=id==null?new CvTemplate():templates.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy mẫu CV"));
        t.setName(input.name().trim()); t.setSlug(input.slug()); t.setPremium(input.isPremium()); t.setActive(input.isActive());
        t.setLayoutConfig(input.layoutConfig().toString()); return view(templates.saveAndFlush(t));
    }
    public TemplateView view(CvTemplate t) {
        try { return new TemplateView(t.getId(),t.getName(),t.getSlug(),t.isPremium(),t.isActive(),json.readTree(t.getLayoutConfig()),t.getCreatedAt()); }
        catch(java.io.IOException e) { throw new IllegalStateException("Invalid stored template",e); }
    }
}
