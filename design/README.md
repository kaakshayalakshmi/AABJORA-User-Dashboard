# AABJORA interface handoff

The six SVG references show desktop discovery, mobile discovery, the details page, signup, administrator analytics and the account dashboard. These are grouped vector exports from the running layouts, with an embedded raster illustration and sample data. Counts reflect an isolated test database after importing remote jobs.

Drag each SVG into an empty Figma Design file. Ungroup the imported artwork to adjust individual elements. If fonts, SVG masks or embedded images render differently, use the running browser interface as the reference. The original illustration and brand mark live in `web/public/`. Native Figma components, constraints and interactive prototype links are not included.

| Element | Design choice |
| --- | --- |
| Identity | A folded A, purple primary action and a warm orange accent shared with the paper-plane illustration |
| Typography | Plus Jakarta Sans for headings, Inter for text and forms |
| Light | White cards, dark navy text, violet actions and a soft lavender search area |
| Dark | Dark surfaces, light text, lavender links and mint status labels |
| Solarized | Warm cream background, deep blue-green text and teal controls |
| Discovery | Keywords and location in the search bar. Field, mode, pay, dates and channel filters below it |
| Responsive layout | Three, two or one card per row. On narrow screens the filter bar scrolls horizontally |
| Interaction | Text labels accompany status colours, dialogs support Escape, and forms retain their input on validation errors |

The source of truth for responsive sizing and theme tokens is `web/src/styles.css`.
