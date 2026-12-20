package in.aabjora;

import java.nio.file.*;
import java.time.*;
import java.util.*;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
class Messages {

    private final JdbcClient db;
    private final ApplicationEventPublisher events;
    private final JavaMailSender mail;

    @Value("${spring.mail.host}")
    String host;

    @Value("${portal.from}")
    String from;

    @Value("${portal.url}")
    String base;

    @Value("${portal.local}")
    String local;

    Messages(JdbcClient db, ApplicationEventPublisher events, JavaMailSender mail) {
        this.db = db;
        this.events = events;
        this.mail = mail;
    }

    record Email(String recipient, String subject, String body) {}

    record Notice(long id, String message, String target, boolean seen, LocalDateTime createdAt) {}

    record Reminder(
        long userId,
        long opportunityId,
        String title,
        String company,
        LocalDate deadline,
        LocalDate opensOn
    ) {}

    void notify(long user, String message, String target, String key) {
        db.sql("INSERT INTO notifications(user_id,message,target,reminder_key) VALUES (?,?,?,?)")
            .params(user, message, target, key)
            .update();
        var recipient = db
            .sql("SELECT email FROM users WHERE id=?")
            .param(user)
            .query(String.class)
            .single();
        email(recipient, "AABJORA application update", message + "\n\n" + base + target);
    }

    boolean localDelivery() {
        return host.isBlank();
    }

    void email(String recipient, String subject, String body) {
        events.publishEvent(new Email(recipient, subject, body));
    }

    @Async
    @TransactionalEventListener(fallbackExecution = true)
    public void deliver(Email email) {
        try {
            if (host.isBlank()) {
                Path outbox = Files.createDirectories(Path.of(local, "outbox"));
                String file = System.currentTimeMillis() + "-" + UUID.randomUUID() + ".txt";
                Files.writeString(
                    outbox.resolve(file),
                    "To: " + email.recipient() + "\nSubject: " + email.subject() + "\n\n" + email.body()
                );
                return;
            }
            var msg = new SimpleMailMessage();
            msg.setFrom(from);
            msg.setTo(email.recipient());
            msg.setSubject(email.subject());
            msg.setText(email.body());
            mail.send(msg);
        } catch (Exception e) {
            LoggerFactory.getLogger(Messages.class).warn(
                "Email delivery failed. Check SMTP or local outbox permissions ({})",
                e.getClass().getSimpleName()
            );
        }
    }

    @GetMapping
    List<Notice> inbox(@AuthenticationPrincipal Jwt user) {
        return db
            .sql(
                "SELECT id,message,target,seen,created_at AS createdAt FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 100"
            )
            .param(Portal.id(user))
            .query(Notice.class)
            .list();
    }

    @PutMapping("/read")
    void markRead(@AuthenticationPrincipal Jwt user) {
        db.sql("UPDATE notifications SET seen=TRUE WHERE user_id=?").param(Portal.id(user)).update();
    }

    @Scheduled(initialDelay = 15000, fixedDelay = 3600000)
    @Transactional
    public void remind() {
        var today = Portal.today();
        var rows = db
            .sql(
                """
                SELECT b.user_id AS userId,b.opportunity_id AS opportunityId,o.title,o.company,o.deadline,o.opens_on AS opensOn
                FROM bookmarks b JOIN opportunities o ON b.opportunity_id=o.id JOIN users u ON b.user_id=u.id
                WHERE u.enabled=TRUE AND o.archived=FALSE
                  AND (o.deadline BETWEEN ? AND ? OR o.opens_on=?)
                  AND NOT EXISTS(SELECT 1 FROM applications a WHERE a.user_id=b.user_id AND a.opportunity_id=o.id)
                """
            )
            .params(today, today.plusDays(3), today)
            .query(Reminder.class)
            .list();
        for (var row : rows) {
            boolean opening = today.equals(row.opensOn());
            if (row.opensOn() != null && row.opensOn().isAfter(today)) continue;
            String date = opening ? "opens " + today : "closes " + row.deadline();
            String key = row.userId() + "-" + row.opportunityId() + "-" + date;
            if (
                db
                    .sql("SELECT COUNT(*) FROM notifications WHERE reminder_key=?")
                    .param(key)
                    .query(Integer.class)
                    .single() == 0
            ) notify(
                row.userId(),
                row.title() +
                    " at " +
                    row.company() +
                    " " +
                    date +
                    ". Check the listing for exact times.",
                "/opportunity/" + row.opportunityId(),
                key
            );
        }
    }
}
