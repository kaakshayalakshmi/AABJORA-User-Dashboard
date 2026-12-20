# Verification guide

Use a dedicated local test installation. Keep live SMTP off during tests. Browser and Postman runs create synthetic accounts and records. They do not submit applications to third-party employers.

## Checks completed on 21 December 2026

| Check | Result |
| --- | --- |
| React TypeScript build | Passed with Node 24 and Vite |
| Spring Boot clean package | Five JUnit tests passed with Java 21 and H2 |
| Google Chrome for Testing 159 headless | Both workflows passed twice on a local MySQL 8.4 server, including after adding 100 feed entries |
| Postman collection via Newman | 26 requests and 32 assertions passed on MySQL |
| Mail delivery | A loopback SMTP receiver accepted status and reset messages. The local text outbox also supported an end-to-end password reset |
| Jobicy import | The live provider supplied 100 entries in the test database. A fixture test also covered duplicate URLs, invalid hosts and expired data |
| Native quick start | The Linux launcher created credentials, served 24 initial entries and retained the catalogue across a restart |
| Design | Six SVG documents parsed and rendered in Chrome. Native Figma import was not tested |

The browser tests cover 320, 390, 768, 1024 and 1440 pixel viewports. They exercise filtering, routes, dark and solarized themes, profile editing, PDF transfers, saved roles, submission, admin review, status history, withdrawal, notifications, sign-out and listing creation, editing and deletion. The test PDF is a small multipart fixture for transfer and validation. Use an actual sample résumé for your demonstration.

The Spring tests also check CSRF enforcement, invalid credentials, user isolation, token revocation, denied admin access, one-time reset links, account suspension, invalid PDFs, blocked duplicate applications, date restrictions, final states and reminder deduplication.

Windows launch, the Docker Compose build, the user's own MySQL installation, external inbox delivery and any third-party application submission were not tested. This is local integration testing, not a production security audit.

## Reproduce

1. Build the React frontend and run `mvn clean package` at the project root with Java 21. The Java tests use their own H2 databases, regardless of the runtime data source.
2. Start the packaged server with a fresh test database and the practice examples enabled. Use a separate test administrator via `ADMIN_EMAIL` and `ADMIN_PASSWORD` at first launch. For the browser suite, set the same two environment variables in the test terminal.
3. With Chrome installed, run `npm test` from `web`. Set `CHROME_PATH` for a custom Chrome or Chrome Headless Shell executable. The second test skips if administrator credentials are absent.
4. Import [AABJORA.postman_collection.json](AABJORA.postman_collection.json) into Postman and run it in order. Cookies must be enabled. The default base URL is `http://localhost:8080`. A local synthetic tracker entry simulates an external application. It never navigates to the employer's form. The collection refreshes the CSRF token after logout.
5. To repeat the API checks from the project root with the command-line runner, use `npx newman run docs/AABJORA.postman_collection.json`. Avoid running multiple copies in parallel because the app limits authentication attempts per minute.
