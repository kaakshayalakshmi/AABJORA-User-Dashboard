package in.aabjora;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final JdbcClient db;
    private final BCryptPasswordEncoder passwords;
    private final JwtEncoder encoder;
    private final Messages messages;
    private final String dummy;
    private final Map<String, Integer> attempts = new ConcurrentHashMap<>();

    @Value("${portal.url}")
    String base;

    AuthController(
        JdbcClient db,
        BCryptPasswordEncoder passwords,
        JwtEncoder encoder,
        Messages messages
    ) {
        this.db = db;
        this.passwords = passwords;
        this.encoder = encoder;
        this.messages = messages;
        dummy = passwords.encode(Security.randomToken());
    }

    record Signup(
        @NotBlank @Size(max = 90) String name,
        @Email @NotBlank @Size(max = 254) @Pattern(regexp = ".+@.+[.].+") String email,
        @NotBlank @Size(max = 72) String password
    ) {}

    record Login(
        @Email @NotBlank @Size(max = 254) String email,
        @NotBlank @Size(max = 72) String password
    ) {}

    record EmailInput(@Email @NotBlank @Size(max = 254) String email) {}

    record Reset(@NotBlank @Size(max = 100) String token, @NotBlank @Size(max = 72) String password) {}

    record Account(
        long id,
        String email,
        String userRole,
        String passwordHash,
        int tokenVersion,
        boolean enabled
    ) {}

    static String normalized(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    static void validatePassword(String password) {
        if (
            password.length() < 10 ||
            password.getBytes(StandardCharsets.UTF_8).length > 72 ||
            password.chars().noneMatch(Character::isLetter) ||
            password.chars().noneMatch(Character::isDigit)
        ) throw Errors.invalid(
            "Use at least 10 characters with a letter and number, up to 72 UTF-8 bytes."
        );
    }

    @Scheduled(fixedRate = 60000)
    void clearAttempts() {
        attempts.clear();
    }

    private void limit(HttpServletRequest request, int maximum) {
        String key = request.getRemoteAddr() + request.getRequestURI();
        if (attempts.merge(key, 1, Integer::sum) > maximum) throw new ResponseStatusException(
            HttpStatus.TOO_MANY_REQUESTS,
            "Please try again in a minute."
        );
    }

    @GetMapping("/csrf")
    Map<String, String> csrf(CsrfToken token) {
        return Map.of("token", token.getToken(), "header", token.getHeaderName());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    ProfileController.Profile register(
        @Valid @RequestBody Signup data,
        HttpServletRequest req,
        HttpServletResponse res
    ) {
        limit(req, 12);
        validatePassword(data.password());
        String email = normalized(data.email());
        if (
            db
                .sql("SELECT COUNT(*) FROM users WHERE email=?")
                .param(email)
                .query(Integer.class)
                .single() > 0
        ) throw Errors.conflict("Email already registered. Sign in or reset your password.");
        db.sql("INSERT INTO users (full_name,email,password_hash) VALUES (?,?,?)")
            .params(data.name().trim(), email, passwords.encode(data.password()))
            .update();
        return start(lookup(email).orElseThrow(), res);
    }

    private Optional<Account> lookup(String email) {
        return db
            .sql(
                "SELECT id,email,user_role AS userRole,password_hash AS passwordHash,token_version AS tokenVersion,enabled FROM users WHERE email=?"
            )
            .param(normalized(email))
            .query(Account.class)
            .optional();
    }

    @PostMapping("/login")
    ProfileController.Profile login(
        @Valid @RequestBody Login data,
        HttpServletRequest req,
        HttpServletResponse res
    ) {
        limit(req, 20);
        var account = lookup(data.email());
        boolean matches =
            data.password().getBytes(StandardCharsets.UTF_8).length <= 72 &&
            passwords.matches(data.password(), account.map(Account::passwordHash).orElse(dummy));
        if (!matches || account.isEmpty() || !account.get().enabled()) throw new ResponseStatusException(
            HttpStatus.UNAUTHORIZED,
            "Invalid credentials or inactive account."
        );
        return start(account.get(), res);
    }

    private ProfileController.Profile start(Account u, HttpServletResponse res) {
        var now = Instant.now();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        var claims = JwtClaimsSet.builder()
            .issuer(Security.ISSUER)
            .subject(Long.toString(u.id()))
            .issuedAt(now)
            .expiresAt(now.plusSeconds(Security.LIFETIME))
            .claim("role", u.userRole())
            .claim("version", u.tokenVersion())
            .build();
        var jwt = encoder.encode(JwtEncoderParameters.from(header, claims));
        Security.cookie(res, jwt.getTokenValue(), base.startsWith("https://"));
        return ProfileController.profile(db, u.id());
    }

    @PostMapping("/logout")
    void logout(@AuthenticationPrincipal Jwt jwt, HttpServletResponse res) {
        db.sql("UPDATE users SET token_version=token_version+1 WHERE id=?")
            .param(Portal.id(jwt))
            .update();
        Security.cookie(res, "", base.startsWith("https://"));
    }

    private String digest(String token) {
        try {
            return HexFormat.of().formatHex(
                MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))
            );
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @PostMapping("/forgot")
    @Transactional
    Map<String, String> forgot(@Valid @RequestBody EmailInput input, HttpServletRequest req) {
        limit(req, 5);
        lookup(input.email())
            .filter(Account::enabled)
            .ifPresent(u -> {
                db.sql("SELECT id FROM users WHERE id=? FOR UPDATE")
                    .param(u.id())
                    .query(Long.class)
                    .single();
                db.sql("DELETE FROM resets WHERE user_id=?").param(u.id()).update();
                String token = Security.randomToken();
                db.sql("INSERT INTO resets(user_id,digest,expires_at) VALUES (?,?,?)")
                    .params(u.id(), digest(token), Timestamp.from(Instant.now().plusSeconds(1800)))
                    .update();
                messages.email(
                    u.email(),
                    "Reset your AABJORA password",
                    "Use this single-use link within 30 minutes.\n" +
                        base +
                        "/reset#" +
                        token +
                        "\n\nIf you did not request this, ignore this message."
                );
            });
        return Map.of(
            "message",
            messages.localDelivery()
                ? "In local mode, check the .local/outbox folder for the reset link if you have an active account."
                : "If an active account exists, a password reset link is on its way."
        );
    }

    @PostMapping("/reset")
    @Transactional
    void reset(@Valid @RequestBody Reset data, HttpServletRequest req) {
        limit(req, 10);
        validatePassword(data.password());
        long user = db
            .sql("SELECT user_id FROM resets WHERE digest=? AND expires_at>? FOR UPDATE")
            .params(digest(data.token()), Timestamp.from(Instant.now()))
            .query(Long.class)
            .optional()
            .orElseThrow(() -> Errors.invalid("This link is invalid or expired. Request another link."));
        db.sql("UPDATE users SET password_hash=?,token_version=token_version+1 WHERE id=?")
            .params(passwords.encode(data.password()), user)
            .update();
        db.sql("DELETE FROM resets WHERE user_id=?").param(user).update();
    }
}
