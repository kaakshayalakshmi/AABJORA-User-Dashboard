package in.aabjora;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.simple.JdbcClient;

@SpringBootTest(
    properties = {
        "spring.datasource.url=jdbc:h2:mem:feed;MODE=MySQL;DATABASE_TO_LOWER=TRUE",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "portal.admin=admin@example.test",
        "portal.password=TestsOnly7123",
        "portal.local=target/test-feed",
        "spring.mail.host=",
        "portal.examples=false",
    }
)
class FeedTests {

    @Autowired
    Jobicy provider;

    @Autowired
    ObjectMapper mapper;

    @Autowired
    JdbcClient db;

    @Test
    void importOnlyCurrentSafeProviderLinksAndDeduplicate() throws Exception {
        var jobs = mapper.readTree(
            """
            [
              {"jobTitle":"Designer", "companyName":"Fixture",
               "jobExcerpt":"<b>Product</b> &amp; web", "jobType":["Internship"],
               "salaryMin":20000,"salaryCurrency":"INR","salaryPeriod":"monthly",
               "url":"https://jobicy.com/jobs/999-design"},
              {"jobTitle":"Wrong domain", "companyName":"Fixture","url":"https://example.org/jobs/999-other"},
              {"jobTitle":"Old", "companyName":"Fixture","expiryDate":"2001-01-01","url":"https://jobicy.com/jobs/998-old"}
            ]
            """
        );
        assertEquals(1, provider.importJobs(jobs));
        assertEquals(0, provider.importJobs(jobs));
        var row = db
            .sql("SELECT * FROM opportunities WHERE source='Jobicy'")
            .query(Opportunities.Listing.class)
            .single();
        assertEquals("Product & web", row.description());
        assertEquals("Internship", row.kind());
        assertEquals(20000, row.monthlyPay());
        assertEquals(
            0,
            db
                .sql("SELECT COUNT(*) FROM opportunities WHERE source='Example'")
                .query(Integer.class)
                .single()
        );
    }
}
