package in.aabjora;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class Applications {

    private final JdbcClient db;
    private final Messages messages;

    Applications(JdbcClient db, Messages messages) {
        this.db = db;
        this.messages = messages;
    }

    record Apply(
        @Positive long opportunityId,
        @NotNull @Size(max = 3000) String note,
        boolean confirmedExternal
    ) {}

    record Decision(@NotNull @Pattern(regexp = "SHORTLISTED|ACCEPTED|REJECTED") String stage) {}

    record Step(long applicationId, String stage, LocalDateTime changedAt) {}

    record Entry(
        long id,
        long userId,
        long opportunityId,
        String name,
        String email,
        String title,
        String company,
        String kind,
        String link,
        boolean archived,
        String source,
        String note,
        String stage,
        boolean hasResume,
        LocalDateTime createdAt
    ) {}

    record Tracked(Entry application, List<Step> history) {}

    @PostMapping("/applications")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    Map<String, Long> submit(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Apply form) {
        long user = Portal.id(jwt);
        var job = db
            .sql(Opportunities.SELECT_LISTING + " WHERE id=? AND archived=FALSE FOR UPDATE")
            .param(form.opportunityId())
            .query(Opportunities.Listing.class)
            .optional()
            .orElseThrow(Errors::missing);
        if (
            (job.opensOn() != null && Portal.today().isBefore(job.opensOn())) ||
            (job.deadline() != null && Portal.today().isAfter(job.deadline()))
        ) throw Errors.conflict("This listing is outside its application window.");
        boolean external = !job.link().isBlank();
        if (external != form.confirmedExternal()) throw Errors.invalid(
            "Apply on the employer website first, then confirm to track it here."
        );
        if (!external && form.note().trim().length() < 10) throw Errors.invalid(
            "Write at least 10 characters about your interest."
        );
        var key = new GeneratedKeyHolder();
        try {
            int count = db
                .sql(
                    """
                    INSERT INTO applications(user_id,opportunity_id,stage,note,resume)
                    SELECT id,?,'SUBMITTED',?,CASE WHEN ? THEN NULL ELSE resume END
                    FROM users WHERE id=? AND (resume IS NOT NULL OR ?)
                    """
                )
                .params(job.id(), external ? "" : form.note().trim(), external, user, external)
                .update(key, "id");
            if (count == 0) throw Errors.invalid("Upload a PDF resume on your profile first.");
        } catch (DuplicateKeyException e) {
            throw Errors.conflict("You already have an application for this role.");
        }
        long id = key.getKey().longValue();
        String text = external
            ? "You marked this application as submitted on the employer website. AABJORA only tracks it."
            : "Your application was submitted to " +
              (job.source().equals("Example")
                  ? "the local practice inbox."
                  : "the AABJORA hiring team.");
        event(id, user, "SUBMITTED", job.title() + " at " + job.company() + ". " + text);
        return Map.of("id", id);
    }

    private void event(long id, long user, String stage, String text) {
        db.sql("INSERT INTO history(application_id,stage) VALUES (?,?)").params(id, stage).update();
        messages.notify(user, text, "/applications", null);
    }

    private List<Tracked> list(Long owner) {
        String query = """
        SELECT a.id,a.user_id AS userId,a.opportunity_id AS opportunityId,u.full_name AS name,u.email,o.title,o.company,o.kind,
            o.link,o.archived,o.source,a.note,a.stage,a.resume IS NOT NULL AS hasResume,a.created_at AS createdAt
        FROM applications a JOIN opportunities o ON a.opportunity_id=o.id JOIN users u ON a.user_id=u.id
        """;
        String steps =
            "SELECT h.application_id AS applicationId,h.stage,h.changed_at AS changedAt FROM history h JOIN applications a ON h.application_id=a.id JOIN opportunities o ON a.opportunity_id=o.id ";
        String scope = owner == null ? " WHERE o.link='' " : " WHERE a.user_id=? ";
        Object[] args = owner == null ? new Object[] {} : new Object[] { owner };
        var rows = db
            .sql(query + scope + "ORDER BY a.id DESC")
            .params(args)
            .query(Entry.class)
            .list();
        var events = db
            .sql(steps + scope + "ORDER BY h.id")
            .params(args)
            .query(Step.class)
            .list()
            .stream()
            .collect(Collectors.groupingBy(Step::applicationId));
        return rows
            .stream()
            .map(row -> new Tracked(row, events.getOrDefault(row.id(), List.of())))
            .toList();
    }

    @GetMapping("/applications")
    List<Tracked> mine(@AuthenticationPrincipal Jwt jwt) {
        return list(Portal.id(jwt));
    }

    @GetMapping("/admin/applications")
    List<Tracked> admin() {
        return list(null);
    }

    @GetMapping("/admin/applications/{id}/resume")
    ResponseEntity<byte[]> resume(@PathVariable long id) {
        return ProfileController.attachment(
            db
                .sql("SELECT resume FROM applications WHERE id=? AND resume IS NOT NULL")
                .param(id)
                .query(byte[].class)
                .optional()
                .orElseThrow(Errors::missing)
        );
    }

    @PatchMapping("/admin/applications/{id}")
    @Transactional
    void decide(@PathVariable long id, @Valid @RequestBody Decision next) {
        change(id, null, next.stage());
    }

    @PatchMapping("/applications/{id}/external")
    @Transactional
    void trackExternal(
        @PathVariable long id,
        @AuthenticationPrincipal Jwt jwt,
        @Valid @RequestBody Decision next
    ) {
        change(id, Portal.id(jwt), next.stage());
    }

    @PostMapping("/applications/{id}/withdraw")
    @Transactional
    void withdraw(@PathVariable long id, @AuthenticationPrincipal Jwt jwt) {
        change(id, Portal.id(jwt), "WITHDRAWN");
    }

    record State(long userId, String stage, String link, String title, String company) {}

    private void change(long id, Long owner, String next) {
        State a = db
            .sql(
                """
                SELECT a.user_id AS userId,a.stage,o.link,o.title,o.company FROM applications a
                JOIN opportunities o ON a.opportunity_id=o.id WHERE a.id=? FOR UPDATE
                """
            )
            .param(id)
            .query(State.class)
            .optional()
            .orElseThrow(Errors::missing);
        if (owner != null && owner != a.userId()) throw Errors.missing();
        boolean external = !a.link().isBlank();
        if (
            (owner == null && external) || (owner != null && !external && !next.equals("WITHDRAWN"))
        ) throw Errors.invalid("That change is unavailable for this application.");
        if (
            !Set.of("SUBMITTED", "SHORTLISTED").contains(a.stage()) || a.stage().equals(next)
        ) throw Errors.conflict("This application can no longer move to that stage.");
        db.sql("UPDATE applications SET stage=? WHERE id=?").params(next, id).update();
        event(
            id,
            a.userId(),
            next,
            a.title() +
                " at " +
                a.company() +
                " · " +
                next.toLowerCase(Locale.ROOT) +
                (external
                    ? ". You recorded this update. It does not change the employer’s records."
                    : ".")
        );
    }
}
