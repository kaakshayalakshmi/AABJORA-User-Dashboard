package in.aabjora;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api")
class ProfileController {

    private final JdbcClient db;

    ProfileController(JdbcClient db) {
        this.db = db;
    }

    record Profile(
        long id,
        String email,
        String name,
        String role,
        String city,
        String headline,
        String education,
        String skills,
        String experience,
        boolean hasResume
    ) {}

    record Details(
        @NotBlank @Size(max = 90) String name,
        @NotNull @Size(max = 120) String city,
        @NotNull @Size(max = 150) String headline,
        @NotNull @Size(max = 3000) String education,
        @NotNull @Size(max = 600) String skills,
        @NotNull @Size(max = 4000) String experience
    ) {}

    static Profile profile(JdbcClient db, long id) {
        return db
            .sql(
                """
                SELECT id,email,full_name AS name,user_role AS role,city,headline,
                    COALESCE(education,'') AS education,skills,COALESCE(experience,'') AS experience,
                    resume IS NOT NULL AS hasResume FROM users WHERE id=?
                """
            )
            .param(id)
            .query(Profile.class)
            .optional()
            .orElseThrow(Errors::missing);
    }

    @GetMapping("/session")
    Profile session(@AuthenticationPrincipal Jwt user) {
        return user == null ? null : me(user);
    }

    @GetMapping("/me")
    Profile me(@AuthenticationPrincipal Jwt user) {
        return profile(db, Portal.id(user));
    }

    @PutMapping("/me")
    Profile edit(@AuthenticationPrincipal Jwt user, @Valid @RequestBody Details d) {
        db.sql(
            "UPDATE users SET full_name=?,city=?,headline=?,education=?,skills=?,experience=? WHERE id=?"
        )
            .params(
                d.name().trim(),
                d.city().trim(),
                d.headline().trim(),
                d.education().trim(),
                d.skills().trim(),
                d.experience().trim(),
                Portal.id(user)
            )
            .update();
        return me(user);
    }

    @PostMapping("/me/resume")
    Profile upload(
        @AuthenticationPrincipal Jwt user,
        @RequestParam MultipartFile file
    ) throws IOException {
        byte[] bytes = file.getBytes();
        String pdf = new String(bytes, StandardCharsets.ISO_8859_1);
        if (
            !"application/pdf".equals(file.getContentType()) ||
            bytes.length > 5242880 ||
            !pdf.startsWith("%PDF-") ||
            !pdf.stripTrailing().endsWith("%%EOF")
        ) throw Errors.invalid("Choose a PDF resume up to 5 MB.");
        db.sql("UPDATE users SET resume=? WHERE id=?").params(bytes, Portal.id(user)).update();
        return me(user);
    }

    @DeleteMapping("/me/resume")
    Profile remove(@AuthenticationPrincipal Jwt user) {
        db.sql("UPDATE users SET resume=NULL WHERE id=?").param(Portal.id(user)).update();
        return me(user);
    }

    @GetMapping("/me/resume")
    ResponseEntity<byte[]> download(@AuthenticationPrincipal Jwt user) {
        return attachment(
            db
                .sql("SELECT resume FROM users WHERE id=? AND resume IS NOT NULL")
                .param(Portal.id(user))
                .query(byte[].class)
                .optional()
                .orElseThrow(Errors::missing)
        );
    }

    static ResponseEntity<byte[]> attachment(byte[] data) {
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_PDF)
            .header("Content-Disposition", "attachment; filename=resume.pdf")
            .cacheControl(CacheControl.noStore())
            .body(data);
    }

    @GetMapping("/saved")
    List<Long> saved(@AuthenticationPrincipal Jwt user) {
        return db
            .sql("SELECT opportunity_id FROM bookmarks WHERE user_id=?")
            .param(Portal.id(user))
            .query(Long.class)
            .list();
    }

    @PutMapping("/saved/{id}")
    void save(@AuthenticationPrincipal Jwt user, @PathVariable long id) {
        if (
            db
                .sql("SELECT COUNT(*) FROM opportunities WHERE id=? AND archived=FALSE")
                .param(id)
                .query(Integer.class)
                .single() == 0
        ) throw Errors.missing();
        try {
            db.sql("INSERT INTO bookmarks(user_id,opportunity_id) VALUES (?,?)")
                .params(Portal.id(user), id)
                .update();
        } catch (org.springframework.dao.DuplicateKeyException alreadySaved) {
            /* PUT is idempotent. */
        }
    }

    @DeleteMapping("/saved/{id}")
    void unsave(@AuthenticationPrincipal Jwt user, @PathVariable long id) {
        db.sql("DELETE FROM bookmarks WHERE user_id=? AND opportunity_id=?")
            .params(Portal.id(user), id)
            .update();
    }
}
