package com.timviecnhanh.cv.api;

import com.timviecnhanh.cv.api.Contracts.*;
import com.timviecnhanh.cv.service.CvService;
import com.timviecnhanh.storage.StoredImage;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController @RequestMapping("/api/cvs") @RequiredArgsConstructor @Validated
public class CvController {
    private final CvService service;
    private Long user(Authentication auth) { return (Long)auth.getPrincipal(); }
    @GetMapping public ApiResponse<PageView<CvView>> list(Authentication auth,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        return ApiResponse.ok(service.list(user(auth),page,size));
    }
    @GetMapping("/{id}/check")
    public ApiResponse<CvCheck> check(Authentication auth,@PathVariable Long id) {
        return ApiResponse.ok(service.check(user(auth),id));
    }
    @GetMapping("/{id}") public ApiResponse<CvView> detail(Authentication auth,@PathVariable Long id) { return ApiResponse.ok(service.detail(user(auth),id)); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CvView> create(Authentication auth,@Valid @RequestBody CvInput input) { return ApiResponse.ok(service.create(user(auth),input)); }
    @PostMapping("/{id}/duplicate")
    public ApiResponse<CvView> duplicate(Authentication auth,@PathVariable Long id,
                                          @RequestParam @NotBlank @Size(max=200) String title) {
        return ApiResponse.ok(service.duplicate(user(auth),id,title));
    }
    @PutMapping("/{id}") public ApiResponse<CvView> update(Authentication auth,@PathVariable Long id,@Valid @RequestBody CvInput input) { return ApiResponse.ok(service.update(user(auth),id,input)); }
    @PutMapping("/{id}/skills") public ApiResponse<CvView> skills(Authentication auth,@PathVariable Long id,@Valid @RequestBody SkillUpdate input) { return ApiResponse.ok(service.updateSkills(user(auth),id,input)); }
    @PatchMapping("/{id}/primary") public ApiResponse<CvView> primary(Authentication auth,@PathVariable Long id) { return ApiResponse.ok(service.makePrimary(user(auth),id)); }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(Authentication auth,@PathVariable Long id) { service.delete(user(auth),id); }
    @PostMapping(value="/upload",consumes=MediaType.MULTIPART_FORM_DATA_VALUE) @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CvView> upload(Authentication auth,@RequestParam @NotBlank @Size(max=200) String title,@RequestPart MultipartFile file) {
        return ApiResponse.ok(service.upload(user(auth),title,file));
    }
    @PostMapping(value="/{id}/portrait",consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    public ApiResponse<CvView> uploadPortrait(Authentication auth,@PathVariable Long id,
                                               @RequestParam @Positive int expectedVersion,
                                               @RequestPart("file") MultipartFile file) {
        return ApiResponse.ok(service.uploadPortrait(user(auth),id,expectedVersion,file));
    }
    @DeleteMapping("/{id}/portrait")
    public ApiResponse<CvView> deletePortrait(Authentication auth,@PathVariable Long id,
                                               @RequestParam @Positive int expectedVersion) {
        return ApiResponse.ok(service.deletePortrait(user(auth),id,expectedVersion));
    }
    @GetMapping(value="/{id}/portrait/{key}")
    public ResponseEntity<byte[]> portrait(Authentication auth,@PathVariable Long id,
                                           @PathVariable @Pattern(regexp="[a-f0-9]{64}\\.(?:jpg|png)") String key) {
        StoredImage image=service.portrait(user(auth),id,key);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(image.contentType()))
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options","nosniff")
                .body(image.bytes());
    }
    @GetMapping("/{id}/versions") public ApiResponse<PageView<RevisionView>> versions(Authentication auth,@PathVariable Long id,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) { return ApiResponse.ok(service.versions(user(auth),id,page,size)); }
    @GetMapping("/{id}/versions/{version}") public ApiResponse<CvView> revision(Authentication auth,@PathVariable Long id,@PathVariable @Positive int version) { return ApiResponse.ok(service.revision(user(auth),id,version)); }
    @PostMapping("/{id}/versions/{version}/restore") public ApiResponse<CvView> restore(Authentication auth,@PathVariable Long id,@PathVariable @Positive int version,@RequestParam @Positive int expectedVersion) { return ApiResponse.ok(service.restore(user(auth),id,version,expectedVersion)); }
    @GetMapping(value="/{id}/pdf",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> pdf(Authentication auth,@PathVariable Long id) { return download(id,service.file(user(auth),id)); }
    @GetMapping(value="/{id}/versions/{version}/pdf",produces=MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> revisionPdf(Authentication auth,@PathVariable Long id,@PathVariable @Positive int version) { return download(id,service.revisionFile(user(auth),id,version)); }
    public static ResponseEntity<byte[]> download(Long id,byte[] bytes) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).cacheControl(CacheControl.noStore())
            .header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"cv-"+id+".pdf\"")
            .header("X-Content-Type-Options","nosniff").body(bytes);
    }
}
