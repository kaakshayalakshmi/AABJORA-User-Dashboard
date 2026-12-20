package in.aabjora;

import java.time.LocalDate;
import java.time.ZoneId;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@SpringBootApplication
@EnableScheduling
@EnableAsync
public class Portal {

    public static void main(String[] args) {
        SpringApplication.run(Portal.class, args);
    }

    static LocalDate today() {
        return LocalDate.now(ZoneId.of("Asia/Kolkata"));
    }

    static long id(Jwt jwt) {
        return Long.parseLong(jwt.getSubject());
    }
}

@Controller
class Pages {

    @GetMapping({
        "/",
        "/jobs",
        "/internships",
        "/opportunity/{id}",
        "/login",
        "/register",
        "/forgot",
        "/reset",
        "/dashboard",
        "/profile",
        "/applications",
        "/saved",
        "/admin",
        "/inbox",
    })
    String index() {
        return "forward:/index.html";
    }
}
