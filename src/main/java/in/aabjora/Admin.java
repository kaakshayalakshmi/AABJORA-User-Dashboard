package in.aabjora;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
class Admin {

    private final JdbcClient db;

    Admin(JdbcClient db) {
        this.db = db;
    }

    record Member(long id, String name, String email, boolean enabled, LocalDateTime createdAt) {}

    record Access(@NotNull Boolean enabled) {}

    record Stats(
        int users,
        int jobs,
        int internships,
        int applications,
        int shortlisted,
        int accepted,
        int rejected,
        int withdrawn
    ) {}

    @GetMapping("/users")
    List<Member> users() {
        return db
            .sql(
                "SELECT id,full_name AS name,email,enabled,created_at AS createdAt FROM users WHERE user_role='USER' ORDER BY id DESC"
            )
            .query(Member.class)
            .list();
    }

    @PatchMapping("/users/{id}")
    void access(@PathVariable long id, @Valid @RequestBody Access access) {
        int updated = db
            .sql(
                "UPDATE users SET enabled=?,token_version=token_version+1 WHERE id=? AND user_role='USER'"
            )
            .params(access.enabled(), id)
            .update();
        if (updated == 0) throw Errors.missing();
    }

    @GetMapping("/stats")
    Stats stats() {
        return db
            .sql(
                """
                SELECT (SELECT COUNT(*) FROM users WHERE user_role='USER') AS users,
                    (SELECT COUNT(*) FROM opportunities WHERE archived=FALSE AND kind='Job') AS jobs,
                    (SELECT COUNT(*) FROM opportunities WHERE archived=FALSE AND kind='Internship') AS internships,
                    COUNT(*) AS applications,COUNT(CASE WHEN a.stage='SHORTLISTED' THEN 1 END) AS shortlisted,
                    COUNT(CASE WHEN a.stage='ACCEPTED' THEN 1 END) AS accepted,
                    COUNT(CASE WHEN a.stage='REJECTED' THEN 1 END) AS rejected,
                    COUNT(CASE WHEN a.stage='WITHDRAWN' THEN 1 END) AS withdrawn
                FROM applications a JOIN opportunities o ON a.opportunity_id=o.id WHERE o.link=''
                """
            )
            .query(Stats.class)
            .single();
    }
}
