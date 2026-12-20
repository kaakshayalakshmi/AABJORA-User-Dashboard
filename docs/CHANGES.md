# Integration notes

The original AABJORA discovery and dashboard handovers included multiple React snapshots. Their separate feed proxy, placeholder authentication routes and browser-local account storage have been replaced in this branch.

| Earlier workflow | Integrated workflow |
| --- | --- |
| Separate Vite and Node feed processes | One Spring Boot application serves the production frontend and API locally |
| Browser-local saved IDs and profiles | Authenticated SQL records with user-specific access checks |
| Login and application handoff pages | Registration, login, password reset, submission, withdrawal and tracking routes |
| Remote feed only or fallback demo roles | Dated catalogue, manual Jobicy import and explicitly labelled practice listings |
| Starter dark theme | Light, dark and solarized themes with persisted display preferences |
| Team integration placeholders | Admin publishers, user access controls, review decisions, notification history and dashboard counts |

Old browser data is not silently imported into an authenticated account. Register and upload your profile in this installation. The earlier repositories and their main branches remain independent of this local setup.
