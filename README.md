# Stackova

A complete, buildless, Arabic-first agency website using HTML, CSS and vanilla JavaScript. French and English are included. No framework, package installation, backend or analytics is required.

## Open locally

Open `index.html` directly, or run this optional Node.js preview server from this folder:

```sh
node scripts/serve.mjs
```

Then visit `http://127.0.0.1:4173`. Google Fonts requires an internet connection; local font fallbacks are provided.

## Deploy

The `index.html`, `css`, `js`, `assets` and `favicon.ico` files are the complete static site. A deployment ZIP is supplied next to this project folder.

- **Vercel:** import the folder, choose **Other**, leave the build command empty and use `.` as the output directory. If importing the parent folder, set the root directory to `stackova`.
- **Netlify:** drag the extracted deployment folder into Netlify Drop, or use this folder as the publish directory with no build command.
- **GitHub Pages:** publish the contents of this folder from your chosen branch. All local URLs are relative and work under a repository subpath.

No live deployment has been created. Once the final public domain is known, add a canonical URL and convert `og:image` and `twitter:image` to absolute public URLs.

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
