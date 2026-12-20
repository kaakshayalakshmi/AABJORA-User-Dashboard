package in.aabjora;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.*;
import jakarta.servlet.http.Cookie;
import java.nio.file.*;
import java.util.*;
import java.util.regex.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.*;

@SpringBootTest(
    properties = {
        "spring.datasource.url=jdbc:h2:mem:portal;MODE=MySQL;DATABASE_TO_LOWER=TRUE",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "portal.admin=admin@example.test",
        "portal.password=TestOnly5846",
        "portal.local=target/test-local",
        "spring.mail.host=",
        "portal.examples=true",
    }
)
@AutoConfigureMockMvc
class PortalTests {

    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper json;

    @Autowired
    Messages reminders;

    Cookie csrf;
    String token;
    Cookie user;
    static final String PASS = "TestOnly5846";

    @BeforeEach
    void start() throws Exception {
        var response = mvc
            .perform(get("/api/auth/csrf"))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse();
        csrf = response.getCookie("XSRF-TOKEN");
        token = json.readTree(response.getContentAsString()).get("token").asText();
    }

    MvcResult send(MockHttpServletRequestBuilder call, Object body, int expected) throws Exception {
        call.cookie(csrf).header("X-XSRF-TOKEN", token);
        if (user != null) call.cookie(user);
        if (body != null) call.contentType("application/json").content(json.writeValueAsBytes(body));
        return mvc.perform(call).andExpect(status().is(expected)).andReturn();
    }

    JsonNode read(String path) throws Exception {
        return json.readTree(send(get(path), null, 200).getResponse().getContentAsString());
    }

    Cookie auth(String path, String email, String password) throws Exception {
        var response = send(
            post("/api/auth/" + path),
            Map.of("name", "Test Student", "email", email, "password", password),
            path.equals("login") ? 200 : 201
        ).getResponse();
        user = response.getCookie(Security.COOKIE);
        assertTrue(user.isHttpOnly());
        return user;
    }

    @Test
    void authenticationAndRevocation() throws Exception {
        send(get("/api/me"), null, 401);
        mvc.perform(post("/api/auth/login")).andExpect(status().isForbidden());
        var signup = Map.of("name", "Test", "password", PASS, "email", "first@example.test");
        send(post("/api/auth/register"), Map.of("name", "Test", "email", "bad", "password", "123"), 400);
        Cookie original = auth("register", signup.get("email"), PASS);
        send(post("/api/auth/register"), signup, 409);
        assertEquals("USER", read("/api/me").get("role").asText());
        send(get("/api/admin/stats"), null, 403);
        send(post("/api/auth/logout"), null, 200);
        user = original;
        send(get("/api/me"), null, 401);
        user = null;
        send(post("/api/auth/login"), Map.of("email", signup.get("email"), "password", "wrong"), 401);
    }

    @Test
    void resetIsOneTimeAndRevokesOldSession() throws Exception {
        String email = "recover" + UUID.randomUUID() + "@example.test";
        auth("register", email, PASS);
        send(post("/api/auth/forgot"), Map.of("email", email), 200);
        var dir = Path.of("target/test-local/outbox");
        String code = null;
        for (int attempt = 0; attempt < 50 && code == null; attempt++) {
            Thread.sleep(60);
            if (!Files.exists(dir)) continue;
            try (var files = Files.list(dir)) {
                for (Path file : files.toList()) {
                    String body = Files.readString(file);
                    var matcher = Pattern.compile("/reset#([A-Za-z0-9_-]+)").matcher(body);
                    if (body.contains(email) && matcher.find()) code = matcher.group(1);
                }
            }
        }
        assertNotNull(code);
        var reset = Map.of("token", code, "password", "AnotherTest454");
        send(post("/api/auth/reset"), reset, 200);
        send(post("/api/auth/reset"), reset, 400);
        send(get("/api/me"), null, 401);
        auth("login", email, reset.get("password"));
    }

    @Test
    void studentAndAdminWorkflow() throws Exception {
        var student = auth("register", "applicant@example.test", PASS);
        long uid = read("/api/me").get("id").asLong();
        var listings = read("/api/opportunities");
        long role = 0,
            job = 0;
        for (var row : listings) {
            if (row.get("source").asText().equals("Example")) {
                if (row.get("kind").asText().equals("Job")) job = row.get("id").asLong();
                else role = row.get("id").asLong();
            }
        }
        assertTrue(role > 0 && job > 0);
        send(
            put("/api/me"),
            Map.of(
                "name",
                "Student",
                "city",
                "Chennai",
                "headline",
                "Designer",
                "skills",
                "Java, Figma",
                "education",
                "BE",
                "experience",
                "Portfolio"
            ),
            200
        );
        assertEquals("Chennai", read("/api/me").get("city").asText());
        send(put("/api/saved/" + role), null, 200);
        send(put("/api/saved/" + role), null, 200);
        assertEquals(1, read("/api/saved").size());
        var form = Map.of("opportunityId", role, "note", "My project uses React and Java.");
        send(post("/api/applications"), form, 400);
        var bad = new MockMultipartFile("file", "x.pdf", "application/pdf", "hi".getBytes());
        send(multipart("/api/me/resume").file(bad), null, 400);
        var pdf = new MockMultipartFile(
            "file",
            "resume.pdf",
            "application/pdf",
            "%PDF-1.7\n%%EOF".getBytes()
        );
        send(multipart("/api/me/resume").file(pdf), null, 200);
        assertArrayEquals(
            pdf.getBytes(),
            send(get("/api/me/resume"), null, 200).getResponse().getContentAsByteArray()
        );
        send(post("/api/applications"), form, 201);
        send(post("/api/applications"), form, 409);
        long id = read("/api/applications").get(0).at("/application/id").asLong();
        send(post("/api/applications"), Map.of("opportunityId", job, "note", "I am a designer."), 201);
        long second = read("/api/applications").get(0).at("/application/id").asLong();
        send(post("/api/applications/" + second + "/withdraw"), null, 200);
        send(patch("/api/applications/" + id + "/external"), Map.of("stage", "ACCEPTED"), 400);
        auth("register", "another@example.test", PASS);
        send(post("/api/applications/" + id + "/withdraw"), null, 404);
        send(get("/api/admin/applications/" + id + "/resume"), null, 403);
        assertTrue(read("/api/applications").isEmpty());
        auth("login", "admin@example.test", PASS);
        assertTrue(read("/api/admin/applications").size() >= 2);
        assertTrue(read("/api/admin/stats").get("applications").asInt() >= 2);
        send(get("/api/admin/applications/" + id + "/resume"), null, 200);
        String path = "/api/admin/applications/" + id;
        send(patch(path), Map.of("stage", "SHORTLISTED"), 200);
        send(patch(path), Map.of("stage", "ACCEPTED"), 200);
        send(patch(path), Map.of("stage", "REJECTED"), 409);
        var admin = user;
        user = student;
        assertEquals(3, read("/api/applications").get(1).get("history").size());
        assertTrue(read("/api/notifications").size() >= 5);
        send(put("/api/notifications/read"), null, 200);
        assertTrue(read("/api/notifications").get(0).get("seen").asBoolean());
        user = admin;
        send(patch("/api/admin/users/" + uid), Map.of("enabled", false), 200);
        user = student;
        send(get("/api/me"), null, 401);
    }

    @Test
    void adminListingsAndReminder() throws Exception {
        Cookie admin = auth("login", "admin@example.test", PASS);
        var input = (com.fasterxml.jackson.databind.node.ObjectNode) read("/api/opportunities").get(0);
        input
            .put("link", "")
            .put("title", "Reminder role")
            .putNull("opensOn")
            .put("deadline", Portal.today().plusDays(1).toString());
        String path = "/api/admin/opportunities";
        long id = json
            .readTree(send(post(path), input, 201).getResponse().getContentAsString())
            .get("id")
            .asLong();
        var student = auth("register", "deadline@example.test", PASS);
        send(put("/api/saved/" + id), null, 200);
        reminders.remind();
        reminders.remind();
        assertEquals(1, read("/api/notifications").size());
        user = admin;
        input.put("deadline", Portal.today().minusDays(1).toString());
        send(put(path + "/" + id), input, 200);
        user = student;
        send(post("/api/applications"), Map.of("opportunityId", id, "note", "Testing dates"), 409);
        user = admin;
        send(delete(path + "/" + id), null, 200);
        send(get("/api/opportunities/" + id), null, 404);
    }
}
