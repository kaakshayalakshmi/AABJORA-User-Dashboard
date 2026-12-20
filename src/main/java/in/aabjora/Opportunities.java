package in.aabjora;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.net.URI;
import java.time.LocalDate;
import java.util.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class Opportunities {

    // Match record component names directly on both MySQL and H2.
    static final String SELECT_LISTING = """
    SELECT id, title, company, kind, category, location, work_mode AS workMode,
           monthly_pay AS monthlyPay, pay_note AS payNote, period, opens_on AS opensOn,
           deadline, skills, description, eligibility, link, source, checked_on AS checkedOn,
           archived FROM opportunities
    """;

    private final JdbcClient db;

    Opportunities(JdbcClient db) {
        this.db = db;
    }

    record Listing(
        long id,
        String title,
        String company,
        String kind,
        String category,
        String location,
        String workMode,
        Integer monthlyPay,
        String payNote,
        String period,
        LocalDate opensOn,
        LocalDate deadline,
        String skills,
        String description,
        String eligibility,
        String link,
        String source,
        LocalDate checkedOn,
        boolean archived
    ) {}

    record Input(
        @NotBlank @Size(max = 150) String title,
        @NotBlank @Size(max = 110) String company,
        @NotNull @Pattern(regexp = "Job|Internship") String kind,
        @NotBlank @Size(max = 100) String category,
        @NotBlank @Size(max = 180) String location,
        @NotNull @Pattern(regexp = "On-site|Hybrid|Remote|Unspecified") String workMode,
        @Min(0) @Max(100000000) Integer monthlyPay,
        @NotNull @Size(max = 120) String payNote,
        @NotBlank @Size(max = 110) String period,
        LocalDate opensOn,
        LocalDate deadline,
        @NotNull @Size(max = 500) String skills,
        @NotBlank @Size(max = 5000) String description,
        @NotBlank @Size(max = 3000) String eligibility,
        @NotNull @Size(max = 1000) String link
    ) {}

    @GetMapping("/opportunities")
    List<Listing> listings(
        @RequestParam(defaultValue = "") String q,
        @RequestParam(defaultValue = "") String kind,
        @RequestParam(defaultValue = "") String category,
        @RequestParam(defaultValue = "") String location,
        @RequestParam(defaultValue = "0") int minPay
    ) {
        return db
            .sql(
                SELECT_LISTING +
                    """
                    WHERE archived=FALSE
                      AND (?='' OR kind=?) AND (?='' OR category=?)
                      AND LOWER(location) LIKE LOWER(?) AND COALESCE(monthly_pay,0)>=?
                      AND LOWER(CONCAT(title,' ',company,' ',category,' ',skills)) LIKE LOWER(?)
                    ORDER BY CASE WHEN source='Portal' THEN 0 ELSE 1 END,id
                    """
            )
            .params(kind, kind, category, category, "%" + location + "%", minPay, "%" + q.trim() + "%")
            .query(Listing.class)
            .list();
    }

    @GetMapping("/opportunities/{id}")
    Listing detail(@PathVariable long id) {
        return db
            .sql(SELECT_LISTING + " WHERE id=? AND archived=FALSE")
            .param(id)
            .query(Listing.class)
            .optional()
            .orElseThrow(Errors::missing);
    }

    private void check(Input d) {
        if (
            d.deadline() != null && d.opensOn() != null && d.deadline().isBefore(d.opensOn())
        ) throw Errors.invalid("Deadline must be on or after the opening date.");
        if (d.link().isBlank() && d.deadline() == null) throw Errors.invalid(
            "Set an application deadline."
        );
        if (!d.link().isEmpty()) {
            try {
                var uri = URI.create(d.link());
                if (
                    !"https".equals(uri.getScheme()) ||
                    uri.getHost() == null ||
                    uri.getUserInfo() != null
                ) throw new IllegalArgumentException();
            } catch (IllegalArgumentException e) {
                throw Errors.invalid("Use an HTTPS address for the application link.");
            }
        }
    }

    private Object[] values(Input d, String source, LocalDate checked) {
        return new Object[] {
            d.title().trim(),
            d.company().trim(),
            d.kind(),
            d.category().trim(),
            d.location().trim(),
            d.workMode(),
            d.monthlyPay(),
            d.payNote(),
            d.period(),
            d.opensOn(),
            d.deadline(),
            d.skills(),
            d.description(),
            d.eligibility(),
            d.link(),
            source,
            checked,
        };
    }

    long insert(Input d, String source, LocalDate checked) {
        check(d);
        var key = new GeneratedKeyHolder();
        db.sql(
            """
            INSERT INTO opportunities(title,company,kind,category,location,work_mode,monthly_pay,pay_note,
              period,opens_on,deadline,skills,description,eligibility,link,source,checked_on)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            """
        )
            .params(values(d, source, checked))
            .update(key, "id");
        return key.getKey().longValue();
    }

    @PostMapping("/admin/opportunities")
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    Listing create(@Valid @RequestBody Input d) {
        return detail(insert(d, d.link().isEmpty() ? "Portal" : "Employer", Portal.today()));
    }

    @PutMapping("/admin/opportunities/{id}")
    @Transactional
    Listing update(@PathVariable long id, @Valid @RequestBody Input d) {
        check(d);
        var current = detail(id);
        if (current.source().equals("Jobicy")) throw Errors.invalid(
            "Remove syndicated roles instead of editing the source."
        );
        if (current.link().isEmpty() != d.link().isEmpty()) throw Errors.invalid(
            "Keep the original application channel. Create a new listing to change it."
        );
        if (!d.link().isEmpty() && !d.link().equals(current.link())) throw Errors.invalid(
            "Create a separate listing to change the external application link."
        );
        db.sql(
            """
            UPDATE opportunities SET title=?,company=?,kind=?,category=?,location=?,work_mode=?,monthly_pay=?,
              pay_note=?,period=?,opens_on=?,deadline=?,skills=?,description=?,eligibility=?,link=?,source=?,checked_on=?
            WHERE id=? AND archived=FALSE
            """
        )
            .params(values(d, current.source(), Portal.today()))
            .param(id)
            .update();
        return detail(id);
    }

    @DeleteMapping("/admin/opportunities/{id}")
    @Transactional
    void delete(@PathVariable long id) {
        if (
            db
                .sql("UPDATE opportunities SET archived=TRUE WHERE id=? AND archived=FALSE")
                .param(id)
                .update() == 0
        ) throw Errors.missing();
        db.sql("DELETE FROM bookmarks WHERE opportunity_id=?").param(id).update();
    }
}
