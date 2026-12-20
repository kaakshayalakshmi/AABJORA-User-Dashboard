# AABJORA

A local job and internship portal for the Java Full Stack Development internship at Wyntrix Innovation OPC Private Limited.

Browse graduate roles and placements, save opportunities, submit a résumé, and track decisions. Administrators publish opportunities, review applications, manage users and monitor outcomes. Spring Boot serves both the React interface and the REST API on one origin.

## Open the portal

| Starting point | What to do |
| --- | --- |
| Compiled local ZIP | Extract to a writable folder. Install Java 21 if needed. On Windows, double-click `Start-AABJORA.cmd`. On macOS or Linux, run `bash start-aabjora.sh`. |
| Source from GitHub | Install JDK 21, Maven 3.9 and Node 24. Run the same launcher in the project root to build the first time. Rebuild after source changes with the commands below. |
| MySQL 8.4 with Workbench | Follow [the database guide](docs/SETUP.md) before opening the portal to start with MySQL. |
| Docker Desktop | Copy `.env.example` to `.env`, fill in separate strong `DB_PASSWORD` and `ADMIN_PASSWORD` values, then run `docker compose up --build`. |

Open [localhost](http://localhost:8080/) in Chrome. Keep the terminal running. Press Ctrl+C to stop the native process. Use `docker compose down` for Compose. The local launchers keep data between restarts. No cloud deployment is configured.

The first native launch uses a file-backed H2 database unless MySQL is configured. It creates an admin account and puts the random initial credentials in `.local/admin.txt` unless you supply an admin password. Keep this folder private. A student cannot register as an administrator.

## Five-minute demonstration

1. Register a student account with a test email. Choose a password with at least ten characters, a letter and a number.
2. Open **Profile**, enter education, skills and experience, then upload a sample PDF smaller than 5 MB. Save changes.
3. In **Explore**, choose **Apply via → AABJORA**. Open **Java Full Stack Intern**, save it and click **Apply now**. Submit an interest statement. Check **My applications** and **Notifications**.
4. In a separate Incognito window, open [the login page](http://localhost:8080/login). Sign in with the local administrator details. Choose **Applications**, search for the student and shortlist them.
5. Refresh the student window. The timeline now contains two events. Test acceptance or rejection, or withdraw before a final decision. Check the local email files in `.local/outbox/`.
6. In the admin panel, publish a direct listing with no external URL and a future deadline. The role appears in discovery after refresh. Set a deadline within three days and save the role without applying to test a reminder.

## Where applications go

- **Portal** listings accept applications in AABJORA. The administrator gets the applicant's name, email, message and a copy of the résumé at submission time.
- **Practice** listings demonstrate this workflow without a real vacancy. Set `INCLUDE_EXAMPLES=false` before starting an empty database to omit them. Existing examples can be removed from the admin panel.
- **Employer, SWAYAM Plus and Jobicy** listings open the source. After applying there, use **I’ve applied · Track here** to maintain a personal record. Updating or withdrawing a personal record does not change the employer's application. These entries are hidden from the admin review queue.

The initial catalogue includes 22 sourced entries checked on 20 December 2026, including 2027 programmes. Openings change. Confirm eligibility and application dates on the source page. The admin's **Import from Jobicy** action can add up to 100 recent remote roles per refresh. See [source notes](docs/SOURCES.md).

## Build and test from source

Run from the project root. The frontend build must precede Maven packaging.

```sh
cd web
npm ci
npm run build
cd ..
mvn clean package
java -jar target/aabjora-1.0.0.jar
```

For frontend development, leave Spring running and run `npm run dev` inside `web`. The Vite dev server proxies `/api` to Spring. In VS Code, **Terminal → Run Task → Run AABJORA on localhost** builds both parts. There is also a Chrome launch configuration.

| Location | Purpose |
| --- | --- |
| `src/main/java/in/aabjora/` | Security, profiles, listings, applications, notifications and administration |
| `src/main/resources/` | Database schema, configuration and curated catalogue |
| `src/test/` | Spring integration tests with isolated in-memory databases |
| `web/src/` | Typed React components, routes, API client, shared styles and themes |
| `web/tests/` | Chrome workflows for students and administrators |
| `design/` | Editable SVG screen references for Figma |
| `docs/` | [Configuration](docs/SETUP.md), [architecture and APIs](docs/API.md), [verification](docs/TESTING.md) and Postman collection |

## Local use

Default email delivery writes private files under `.local/outbox`. Configure an SMTP account to deliver to registered addresses. Use fictitious data for demonstrations. Before public use, add mailbox verification, scanning for uploaded PDFs, durable delivery retries, private file retention controls, operational monitoring and an independent security review. Do not publish personal data, local settings, generated credentials or database files.
