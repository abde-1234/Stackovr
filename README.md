# Stackova

A static agency website using HTML, CSS and vanilla JavaScript. The build pre-renders French (`/`), Arabic (`/ar`) and English (`/en`). GA4 is loaded only after explicit analytics consent.

## Open locally

Use Node.js 22 or later. From this folder (use `npm.cmd` if PowerShell blocks `npm.ps1`):

```sh
npm ci
npm run build
npm run lint
npm run dev
```

Then visit `http://localhost:3000`. The server serves the generated `dist/` folder; rebuild after source edits. Google Fonts requires an internet connection; local font fallbacks are provided. Opening HTML directly does not test HTTP routing or consent persistence correctly.

## Deploy

Production domain: `https://www.stackovr.com/`. Deployment requires the owner's explicit approval. Do not push to `main` or trigger Vercel as part of local validation.

- **Vercel:** use the repository root, the **Other** framework preset, `npm run build`, and `dist` as output. These values are pinned in `vercel.json`. Its ordered routes preserve domain redirects, clean language URLs, cache/security headers, and serve `404.html` with status **404** after filesystem lookup. Do not add an SPA fallback to `index.html`.
- **Other static hosts:** publish `dist/` and configure the three language routes, canonical redirects, and a real HTTP 404 fallback explicitly. Root-relative assets require deployment at the domain root.

The local Express server mirrors the intended routes but does not certify Vercel's production settings. After an authorized preview deployment, repeat HTTP checks on Vercel before promoting it. Generated reports, screenshots and raw test traffic stay in the gitignored `validation/` folder.

## SEO and GA4 validation

Run `node scripts/validate-ga4-transport.mjs` for the multilingual consent and privacy matrix in Chrome. It inspects the real tag's outgoing requests, including headers, decoded query strings and batched POST bodies. Only the loader is forwarded to Google Tag Manager. The audit writes anonymized results to `validation/ga4-transport-audit.json`. For a protected Preview, `QA_STORAGE_STATE` can point to a local Playwright session scoped to that host.

After agreement the site strips the query and unknown fragments, keeps valid anchors and loads the tag in an empty same-origin frame. This keeps enhanced measurement listeners away from the site's forms, links and history. This frame is not a security sandbox. The tag has first-party cookies and receives only the page URL without query or fragment, the page title, and controlled event fields. Referrer attribution, campaign parameters, automatic site interactions and free-form project names are deliberately omitted. Language links transfer two language codes in tab storage for one use on the destination page.

Install test tools with `npm ci --prefix tools/screenshots`. With the local server running, execute `node scripts/validate-seo-ga4.mjs`. It opens real headless Chrome, exercises all nine widths in three languages, and writes screenshots and JSON evidence to `validation/`. The installed Chrome path is Windows-specific. The real Google tag is loaded after consent; collection requests are intercepted before delivery so QA does not pollute the production GA4 property.

Set `QA_URL` to the actual HTTPS Preview URL to run the same browser tests against Vercel. Set `QA_OUTPUT` to a subfolder such as `validation/preview` to keep its evidence separate from local results. Virtual-host simulation runs only on localhost; the Preview is tested using its actual hostname. The tests also compare deployed canonical/hreflang, JSON-LD and the founder image with the validated source.

For the configuration test, download the official [Vercel JSON schema](https://openapi.vercel.sh/vercel.json) and [Schema.org vocabulary](https://schema.org/version/latest/schemaorg-current-https.jsonld), then run `node scripts/validate-configuration.mjs <vercel-schema.json> <schemaorg-vocabulary.json>`. This validates route order, JSON-LD types/property domains, and preservation against baseline commit `5113a7dd581036a86ea69d66cdf214446d95d427` (overridable with `QA_BASELINE`). It does not replace a Vercel preview or Google's Rich Results Test.

## Content and behavior

- Seven anchored sections, sticky navigation, active section marker and mobile disclosure menu.
- Arabic RTL / French and English LTR, with a saved language preference. All interface copy and validation messages are in `js/translations.js`.
- Service cards select the corresponding project type in the quote form.
- FAQ allows one expanded answer at a time, with keyboard controls and ARIA state.
- Five real portfolio projects: Juff Coffee, Embera QR Menu, Smart QR Menu, Azuria QR Menu and Crispyo Digital Menu. Native Live Preview links open in new tabs. The grid uses three columns on desktop, two on tablet and one on mobile, preserving the site's card styling and reveal animations.
- Required-field and contact validation. The form opens a WhatsApp draft; the visitor reviews and sends it themselves. A direct message link remains available if popups are blocked. No submission is claimed to have been received.
- Confirmed business phone: **+212 708 978 645**. The user requested the number only; no email or unverified social profiles are displayed.
- Reduced-motion support, skip link, focus indicators and responsive layouts from 320px upward.
- No fabricated ratings, client totals, testimonials or case-study results.

## Editing

The runnable files are `index.html`, `css/*.css`, and `js/*.js`. `scripts/build.mjs` is an optional authoring helper that generates the static Arabic HTML. If changing the HTML structure permanently, also update that helper before regenerating.

```sh
node scripts/build.mjs
node scripts/check.mjs
```

The WhatsApp number has one source of truth: `STACKOVA_CONFIG.whatsapp` in `js/config.js`. After changing it, run `node scripts/build.mjs` to refresh the static fallback links, displayed number and organization metadata.

Portfolio project names, URLs and screenshot paths are maintained in `assets/projects.json`; localized descriptions and categories live in `js/translations.js`. After editing project data, regenerate the HTML with `node scripts/build.mjs`. See `assets/images/portfolio/README.md` for screenshot status and replacement instructions. The previous demo SVGs and `scripts/create-demos.mjs` are retained as unused source assets; they are not displayed for the real projects. Windows image optimization helper: `scripts/optimize-assets.ps1`; normal site operation does not need it.

## Assets

- `assets/images/founder.png`: AI-edited version of the supplied founder photo, retaining facial identity with a white shirt, crossed arms, black glasses and transparent background. Generated with the built-in Imagegen tool, then resized for delivery.
- `assets/images/workspace.jpg`: generated laptop/phone brand scene based on the supplied Stackova logo. Original generated PNG retained as `assets/images/workspace.png`.
- `assets/images/stackova-logo.png` and `stackova-icon.png`: supplied brand artwork; icon resized for the website.
- `public/images/projects/*.webp`: the five screenshots supplied by the user, mapped to their matching projects and compressed to WebP. Original image content and aspect ratios are retained; the existing 16:10 card windows use `object-fit: cover` and top positioning. No project screenshot was generated or recaptured. The five delivered images total approximately 237 KB.
- `assets/images/portfolio/screenshot-unavailable.svg`: retained only as an error fallback. All five project cards now have screenshots. The previous `project-1.svg` through `project-4.svg` demo artwork is unused.
- Generation prompts are recorded in `assets/generated-assets.txt`.
- Original supplied PNGs remain untouched at the project root.

## Verification

`node scripts/check.mjs` checks translation completeness, unique IDs, local asset and anchor resolution, JavaScript syntax, empty and invalid form inputs, all three WhatsApp message languages, Unicode encoding, optional budgets and fallback-link behavior. These tests do not contact WhatsApp or send any message.

Portfolio checks additionally verify all five project names and exact URLs, no duplicated Crispyo card, accessible link labels, safe new-tab links, image lazy loading and explicit screenshot placeholders. `node scripts/check-project-links.mjs` checks the live project URLs; all five returned HTTP 200 on 2026-11-20. This confirms HTTP reachability, not browser rendering.

The portfolio was verified using Playwright with a headless Chromium-based Chrome browser at 390, 768 and 1440 pixels. All five images loaded at each width, with meaningful alt text, cover/top styling, no placeholder labels, the expected 1/2/3-column layout, no horizontal overflow and no JavaScript page errors. The desktop portfolio screenshot was visually inspected. Broader whole-site interaction testing is outside this image-only update.

Development-only image tools are isolated in `tools/screenshots`; they are not runtime dependencies. Reimport supplied PNGs with `node scripts/import-project-images.mjs <source-folder>`, then rebuild. With the local preview server running, `node scripts/verify-project-images.mjs` repeats the image checks. This verification script uses the installed Windows Chrome executable and a temporary, isolated browser session.
