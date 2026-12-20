# Architecture and API guide

The browser renders React and TypeScript pages. Vite builds static assets. Spring MVC serves the assets and JSON API on the same origin. Spring Security checks authentication and roles, and JDBC issues parameterized queries to MySQL or H2. Application, timeline and notification records are committed together. An asynchronous listener handles email after the transaction commits.

## Identity and requests

Send JSON unless uploading a PDF. Keep cookies enabled. Before each state-changing request, GET `/api/auth/csrf` and send the returned token under the returned header name alongside the CSRF cookie. The app and Postman collection handle this. Registration and login return a user profile and set an HTTP-only, same-site JWT cookie scoped to `/api`. Use one origin consistently.

The server signs one-hour tokens with HS256. Each authenticated request checks the issuer, expiry, user role, active flag and token version. Logout, password reset and access changes invalidate earlier sessions. The server hashes passwords using BCrypt at cost 12. Passwords must have a letter and a number, be at least ten characters, and fit within 72 UTF-8 bytes. Reset links use random one-time tokens. Only their SHA-256 digests are stored in the database.

All paths in this table begin with `/api`. Paths under `/admin` require the ADMIN role.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/auth/csrf`, `/session` | Obtain a CSRF token or the current optional session |
| POST | `/auth/register` | Register a student with name, email and password |
| POST | `/auth/login`, `/auth/logout` | Start or revoke a session |
| POST | `/auth/forgot`, `/auth/reset` | Send email, then redeem token with new password |
| GET | `/opportunities`, `/opportunities/{id}` | Public list and details. Optional list parameters are q, kind, category, location and minPay |
| GET, PUT | `/me` | Read or replace name, city, headline, education, skills and experience |
| GET, POST, DELETE | `/me/resume` | Download, upload multipart field file or remove the current PDF |
| GET | `/saved` | Return saved listing IDs |
| PUT, DELETE | `/saved/{id}` | Save or remove a bookmark |
| GET, POST | `/applications` | Read personal timelines or create an application |
| POST | `/applications/{id}/withdraw` | Withdraw an active application or update personal tracking |
| PATCH | `/applications/{id}/external` | Record a self-reported change on an external listing only |
| GET, PUT | `/notifications`, `/notifications/read` | List recent messages or mark them all read |
| GET | `/admin/stats`, `/admin/users` | Counts, outcomes and registered students |
| PATCH | `/admin/users/{id}` | Set enabled to true or false |
| POST | `/admin/opportunities`, `/admin/jobicy` | Publish a listing or request a remote feed import |
| PUT, DELETE | `/admin/opportunities/{id}` | Replace listing details or remove it from discovery |
| GET | `/admin/applications`, `/admin/applications/{id}/resume` | Review direct applications and their PDF snapshots |
| PATCH | `/admin/applications/{id}` | Set stage to SHORTLISTED, ACCEPTED or REJECTED |

**Direct application example** for a portal listing with a PDF already on the profile

```json
{
  "opportunityId": 23,
  "note": "I built a React portfolio with a Java API and would like to work on form validation.",
  "confirmedExternal": false
}
```

Read the actual ID from discovery. The server checks application dates and requires a statement of at least ten characters for a direct submission. It records the decision history and a snapshot of the current résumé. For external records, pass `confirmedExternal=true` only after submission through the provider. No PDF or private application message is copied for those records.

## Data and status rules

| Table | Relationship or constraint |
| --- | --- |
| users | Unique normalized email, password hash, role, profile and current résumé |
| resets | At most one active reset token per user |
| opportunities | Type, employer, field, location, work mode, compensation, dates and source |
| bookmarks | Composite user and opportunity primary key |
| applications | Unique user and opportunity pair, status and optional PDF snapshot |
| history | Ordered changes belonging to one application |
| notifications | Messages for one user with a unique reminder key to prevent repeats |

A new application begins as SUBMITTED. It may move to SHORTLISTED or directly to ACCEPTED or REJECTED. A student can withdraw a submitted or shortlisted application. ACCEPTED, REJECTED and WITHDRAWN are final. A unique database constraint prevents repeat submissions, including after withdrawal. Row locks serialize concurrent updates. Removing a listing archives it and clears bookmarks while preserving existing application history.

Validation failures generally return 400. Missing authentication returns 401. A role or CSRF failure returns 403. A record that does not exist or belongs to another applicant returns 404. Duplicate applications, invalid transitions and unavailable windows return 409. Auth request limits and feed cooldowns may return 429.

## Scope and references

The initial implementation fetches a catalogue for browser-side sorting, pagination and filters. Before a large deployment, move pagination and search to indexed server queries. Apply HTTPS, secret management, a retention policy for application snapshots, audited administration, malware scanning and stronger account verification. The current PDF checks cover size, declared type and file markers. They do not scan document contents. A single-process scheduler and local throttling are suitable for the localhost demonstration.

- [Spring Security password storage](https://docs.spring.io/spring-security/reference/features/authentication/password-storage.html)
- [Spring Security CSRF protection](https://docs.spring.io/spring-security/reference/6.5/servlet/exploits/csrf.html)
- [OWASP password reset guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
