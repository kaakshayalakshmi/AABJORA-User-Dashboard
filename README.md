# AABJORA — Opportunities and Student Dashboard

A React/Vite frontend for exploring opportunities and managing a student profile. The development integration retrieves current remote listings from Jobicy and can switch to the team Spring Boot opportunity API without changing presentation components.

## Student profile and dashboard

Open `/dashboard` to manage a student profile, education, skills, experience, a PDF resume and saved opportunities. The default profile and resume storage is local to the current browser and device; it is not an authenticated or production-ready account. The profile service contract and Spring Boot integration requirements are documented in [the dashboard module](src/Abjora%20User%20Dashboard/README.md).

## Run locally

Requires Node.js 24 and npm 11. Open two PowerShell terminals in the project directory.

Terminal 1:

```powershell
npm ci
npm run dev:feed
```

Terminal 2:

```powershell
npm run dev
```

Open the URL printed by Vite. The feed proxy requires internet access. If the provider is unavailable, the application reports an error; it does not substitute demo listings. The local proxy caches requests for at least one hour to respect provider terms.

`npm run build`, `npm run lint`, and `npm run test` verify the frontend build, code quality, and unit tests respectively.

## Team Spring Boot integration

Copy `.env.example` to `.env` and set `VITE_OPPORTUNITY_SOURCE=spring` when the team backend exposes `GET /api/opportunities` and `GET /api/opportunities/{id}`. Set `VITE_API_BASE_URL` to that backend. The adapter accepts an array, Spring `Page.content`, `opportunities`, or `items` response and does not fall back to fabricated data when a request fails.

`VITE_APPLICATION_ROUTE` identifies the teammate-owned application flow. It receives only `opportunityId`, title, company, deadline, and type. Live Jobicy records continue to open their original source instead of reporting a false submission.

## Figma handoff

The editable file is [AABJORA — Opportunity Discovery UI/UX](https://www.figma.com/design/Xgs1ztcMiqVnBTZjtSrONi/AABJORA-%E2%80%94-Opportunity-Discovery-UI-UX?node-id=0-1). It contains local components, a desktop homepage and a browse-opportunities frame. Figma reported exhausted daily AI credits; details, responsive frames, and prototype flow require completion and verification. The sharing dialog indicates team members can view; wider link access was not verified.

Spring Page responses currently load only the first page; filters and load-more operate on the records received. A real team backend, pagination contract, authentication, and CORS policy must be tested together before integration is complete.

## Coverage and limitations

- Jobicy provides remote listings worldwide; a listing's geographic eligibility may exclude India. A remote listing is not necessarily work-from-anywhere.
- The current integration fetches up to 500 listings within Jobicy's recent feed window. It does not aggregate Internshala, Unstop, or every website, and does not guarantee current vacancy status. Consult the original listing before applying.
- Salary fields are displayed when available. Compensation ranges apply only after selecting the original currency and pay period; undisclosed pay is excluded from range results.
- The frontend has no authentication or application-submission backend. Live listings link to their original source.
- This is a development setup, not a production-ready service for thousands of users. See [live source integration](docs/LIVE_SOURCES.md) for scaling and licensing requirements.
- Older documentation and the earlier `AABJORA_UI_UX_Opportunity_Discovery.zip` describe the original illustrative demo and are not the current live-feed build.

## Project structure

`src/` contains the UI and data adapters. `src/Abjora User Dashboard/` contains the student dashboard, its styles, profile service and tests. `server/jobicy.mjs` provides the local feed proxy, and `docs/` contains integration and design notes. Provider data should not be treated as verified facts without checking the original listing.

