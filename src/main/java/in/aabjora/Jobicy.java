package in.aabjora;

import com.fasterxml.jackson.databind.*;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.time.format.DateTimeParseException;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;

/** A manual, server-side refresh. Provider HTML never enters the page. */
@RestController
class Jobicy {

    private final Opportunities roles;
    private final ObjectMapper json;
    private final JdbcClient db;
    private final HttpClient http = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(7))
        .build();
    private Instant next = Instant.EPOCH;
    private static final String ENDPOINT = "https://jobicy.com/api/jobs?count=100";

    Jobicy(Opportunities roles, ObjectMapper json, JdbcClient db) {
        this.roles = roles;
        this.json = json;
        this.db = db;
    }

    @PostMapping("/api/admin/jobicy")
    synchronized Map<String, Integer> sync() {
        if (Instant.now().isBefore(next)) throw new ResponseStatusException(
            HttpStatus.TOO_MANY_REQUESTS,
            "The feed is cached. Try later."
        );
        next = Instant.now().plusSeconds(60);
        try {
            var request = HttpRequest.newBuilder(URI.create(ENDPOINT))
                .timeout(Duration.ofSeconds(18))
                .header("Accept", "application/json")
                .GET()
                .build();
            var response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 429) {
                String wait = response.headers().firstValue("Retry-After").orElse("3600");
                next = wait.matches("[0-9]+")
                    ? Instant.now().plusSeconds(Long.parseLong(wait))
                    : ZonedDateTime.parse(
                          wait,
                          java.time.format.DateTimeFormatter.RFC_1123_DATE_TIME
                      ).toInstant();
            }
            if (response.statusCode() != 200) throw new java.io.IOException();
            JsonNode jobs = json.readTree(response.body()).path("jobs");
            if (!jobs.isArray()) throw new java.io.IOException();
            int count = importJobs(jobs);
            next = Instant.now().plusSeconds(3600);
            return Map.of("added", count);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw Errors.conflict("Job feed interrupted.");
        } catch (java.io.IOException | DateTimeParseException e) {
            throw new ResponseStatusException(
                HttpStatus.BAD_GATEWAY,
                "Jobicy is unavailable. Existing listings remain available."
            );
        }
    }

    private String plain(JsonNode value, int length) {
        String text = HtmlUtils.htmlUnescape(value.asText(""))
            .replaceAll("<[^>]*>", " ")
            .replaceAll("\\s+", " ")
            .strip();
        return text.substring(0, Math.min(text.length(), length));
    }

    int importJobs(JsonNode jobs) {
        int added = 0;
        for (JsonNode item : jobs) {
            String link = item.path("url").asText("");
            if (
                !link.matches("https://jobicy[.]com/jobs/[A-Za-z0-9_-]+/?") || link.length() > 1000
            ) continue;
            if (
                db
                    .sql("SELECT COUNT(*) FROM opportunities WHERE link=?")
                    .param(link)
                    .query(Integer.class)
                    .single() > 0
            ) continue;
            String title = plain(item.path("jobTitle"), 150),
                company = plain(item.path("companyName"), 110);
            if (title.isBlank() || company.isBlank()) continue;
            String type = plain(item.path("jobType").path(0), 70);
            String location = plain(item.path("jobGeo"), 180);
            String category = plain(item.path("jobIndustry").path(0), 100);
            String level = plain(item.path("jobLevel"), 65);
            String details = plain(item.path("jobExcerpt"), 1600);
            String period = plain(item.path("salaryPeriod"), 20),
                currency = plain(item.path("salaryCurrency"), 8);
            int amount = item.path("salaryMin").asInt(0),
                maximum = item.path("salaryMax").asInt(0);
            String pay =
                amount <= 0
                    ? ""
                    : currency + " " + amount + (maximum > amount ? "–" + maximum : "") + " " + period;
            LocalDate expiry = null;
            if (item.hasNonNull("expiryDate")) {
                try {
                    expiry = LocalDate.parse(item.get("expiryDate").asText().split("T")[0]);
                } catch (DateTimeParseException e) {
                    continue;
                }
            }
            if (expiry != null && expiry.isBefore(Portal.today())) continue;
            var record = new Opportunities.Input(
                title,
                company,
                type.toLowerCase(Locale.ROOT).contains("intern") ? "Internship" : "Job",
                category.isBlank() ? "Other" : category,
                location.isBlank() ? "Check region" : location,
                "Remote",
                "INR".equals(currency) && "monthly".equals(period) && amount > 0 ? amount : null,
                pay,
                type.isBlank() ? "Check schedule" : type,
                null,
                expiry,
                "",
                details.isBlank() ? "See the original Jobicy listing." : details,
                (level.isBlank() ? "" : level + ". ") +
                    "Confirm location eligibility and requirements on Jobicy.",
                link
            );
            roles.insert(record, "Jobicy", Portal.today());
            added++;
        }
        return added;
    }
}
