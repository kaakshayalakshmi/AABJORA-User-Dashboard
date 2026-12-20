package in.aabjora;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.*;
import java.time.LocalDate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class Bootstrap implements ApplicationRunner {

    private final JdbcClient db;
    private final BCryptPasswordEncoder passwords;
    private final Opportunities jobs;
    private final ObjectMapper mapper;

    @Value("${portal.admin}")
    String email;

    @Value("${portal.password}")
    String password;

    @Value("${portal.local}")
    String local;

    @Value("${portal.examples}")
    boolean examples;

    Bootstrap(JdbcClient db, BCryptPasswordEncoder passwords, Opportunities jobs, ObjectMapper mapper) {
        this.db = db;
        this.passwords = passwords;
        this.jobs = jobs;
        this.mapper = mapper;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) throws Exception {
        if (
            db.sql("SELECT COUNT(*) FROM users WHERE user_role='ADMIN'").query(Integer.class).single() ==
            0
        ) {
            if (password.isBlank()) {
                password = "Aa9-" + Security.randomToken();
                Path dir = Files.createDirectories(Path.of(local));
                Files.writeString(
                    dir.resolve("admin.txt"),
                    "Local administrator\n" + email + "\n" + password + "\n"
                );
            }
            AuthController.validatePassword(password);
            db.sql("INSERT INTO users(email,full_name,user_role,password_hash) VALUES (?,?,'ADMIN',?)")
                .params(AuthController.normalized(email), "Portal Admin", passwords.encode(password))
                .update();
        }
        if (db.sql("SELECT COUNT(*) FROM opportunities").query(Integer.class).single() != 0) return;
        try (var stream = new ClassPathResource("opportunities.json").getInputStream()) {
            for (var item : mapper.readValue(stream, Opportunities.Input[].class)) {
                String source = item.link().contains("swayamplus.education.gov.in")
                    ? "SWAYAM Plus"
                    : "Employer";
                jobs.insert(item, source, LocalDate.of(2026, 12, 20));
            }
        }
        if (examples) {
            jobs.insert(
                new Opportunities.Input(
                    "Java Full Stack Intern",
                    "AABJORA Labs",
                    "Internship",
                    "Software Development",
                    "Chennai",
                    "Hybrid",
                    15000,
                    "",
                    "4 months",
                    null,
                    Portal.today().plusDays(30),
                    "Java, React, MySQL",
                    "Practice building a job portal, writing REST endpoints and testing a responsive interface.",
                    "Open to learners with a Java project. This sample role is for testing applications locally.",
                    ""
                ),
                "Example",
                null
            );
            jobs.insert(
                new Opportunities.Input(
                    "Junior Product Designer",
                    "AABJORA Studio",
                    "Job",
                    "Design",
                    "India",
                    "Remote",
                    40000,
                    "",
                    "Full-time",
                    null,
                    Portal.today().plusDays(45),
                    "Figma, Prototyping, Accessibility",
                    "Create a mobile onboarding flow, prototype interactions and run usability tests.",
                    "Bring one portfolio project. This is a local example without a real vacancy.",
                    ""
                ),
                "Example",
                null
            );
        }
    }
}
