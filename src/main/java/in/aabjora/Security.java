package in.aabjora;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import jakarta.servlet.http.*;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.*;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.core.*;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.oauth2.server.resource.authentication.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.*;
import org.springframework.web.util.WebUtils;

@Configuration
class Security {

    static final String COOKIE = "aabjora_session";
    static final String ISSUER = "aabjora";
    static final int LIFETIME = 3600;

    static String randomToken() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    @Bean
    BCryptPasswordEncoder passwords() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    SecretKey key(@Value("${portal.secret}") String secret) {
        if (secret.isBlank()) secret = randomToken();
        if (secret.length() < 32) throw new IllegalArgumentException(
            "JWT_SECRET must have at least 32 characters"
        );
        return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    @Bean
    JwtEncoder encoder(SecretKey key) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    @Bean
    JwtDecoder decoder(SecretKey key, JdbcClient db) {
        var decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
        OAuth2TokenValidator<Jwt> active = jwt -> {
            boolean valid =
                jwt.getExpiresAt() != null &&
                jwt.getExpiresAt().isAfter(Instant.now()) &&
                db
                    .sql(
                        "SELECT COUNT(*) FROM users WHERE id=? AND enabled=TRUE AND token_version=? AND user_role=?"
                    )
                    .params(Portal.id(jwt), jwt.getClaim("version"), jwt.getClaimAsString("role"))
                    .query(Integer.class)
                    .single() == 1;
            return valid
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token"));
        };
        decoder.setJwtValidator(
            new DelegatingOAuth2TokenValidator<>(JwtValidators.createDefaultWithIssuer(ISSUER), active)
        );
        return decoder;
    }

    static void cookie(HttpServletResponse response, String token, boolean secure) {
        response.addHeader(
            HttpHeaders.SET_COOKIE,
            ResponseCookie.from(COOKIE, token)
                .httpOnly(true)
                .sameSite("Strict")
                .secure(secure)
                .path("/api")
                .maxAge(token.isEmpty() ? 0 : LIFETIME)
                .build()
                .toString()
        );
    }

    private String readToken(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (
            !path.startsWith("/api/") ||
            (path.startsWith("/api/auth/") && !path.endsWith("/logout")) ||
            path.startsWith("/api/opportunities")
        ) return null;
        var cookie = WebUtils.getCookie(request, COOKIE);
        return cookie == null ? null : cookie.getValue();
    }

    @Bean
    SecurityFilterChain filter(HttpSecurity http) throws Exception {
        var roles = new JwtGrantedAuthoritiesConverter();
        roles.setAuthorityPrefix("ROLE_");
        roles.setAuthoritiesClaimName("role");
        var converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(roles);
        var repository = new CookieCsrfTokenRepository();
        repository.setCookieCustomizer(b -> b.sameSite("Strict").httpOnly(true).path("/api"));
        return http
            .csrf(c -> c.csrfTokenRepository(repository))
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .logout(l -> l.disable())
            .headers(h ->
                h.contentSecurityPolicy(c ->
                    c.policyDirectives(
                        "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'"
                    )
                )
            )
            .authorizeHttpRequests(a ->
                a
                    .requestMatchers("/api/auth/logout")
                    .authenticated()
                    .requestMatchers("/api/auth/**")
                    .permitAll()
                    .requestMatchers(HttpMethod.GET, "/api/session")
                    .permitAll()
                    .requestMatchers(HttpMethod.GET, "/api/opportunities", "/api/opportunities/**")
                    .permitAll()
                    .requestMatchers("/api/admin/**")
                    .hasRole("ADMIN")
                    .requestMatchers("/api/**")
                    .authenticated()
                    .anyRequest()
                    .permitAll()
            )
            .oauth2ResourceServer(o ->
                o.bearerTokenResolver(this::readToken).jwt(j -> j.jwtAuthenticationConverter(converter))
            )
            .build();
    }
}
