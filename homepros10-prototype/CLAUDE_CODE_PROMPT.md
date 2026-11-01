# HomePros10: build brief for Claude Code

Paste everything below the line into Claude Code, from the root of an empty project folder that also contains this `homepros10-prototype/` folder.

---

You are building **HomePros10**, a programmatic-SEO directory of the 10 best home service businesses per area in the USA. Every list has exactly 10 businesses, ranked by Google rating weighted by review count. We start with **5 states only**: Texas, Florida, Arizona, North Carolina, Georgia.

## How I want you to work

- **Confirm the high-level plan and direction with me before building anything.** Small details you can decide yourself.
- **Only do what I ask in the current message.** Don't take extra actions I didn't request.
- For terminal work on my machine, **give me the commands to run myself, always with the `cd` line on top**.
- Keep copy easy to understand, with clear value and structure. Never fancy or clever.
- Build in milestones (below). After each one, stop, show me what changed and how to check it, and wait for my go-ahead.

## Source of truth for design and behavior

`homepros10-prototype/index.html` is a working single-file prototype. Open it in a browser and read its code before planning. Match its **look, copy, page types, URL structure and interactions**. It runs on generated sample data; the real site uses my scraper data (see Data). Note that the prototype uses `#tx--austin--plumbers` hash routes only because it ran in a sandbox; the real site uses real paths like `/tx/austin/plumbers/`.

Photos are in `homepros10-prototype/images/` with SEO file names. Keep the names. Use them as category images; on business pages show them with the caption "Example photo of {service} at work" until a business has its own photo.

## Stack

- **Astro** (static output), TypeScript, plain CSS ported from the prototype's design tokens (light + dark themes). No CSS framework needed.
- **Hosting:** Cloudflare Pages (free, allows commercial use). No server; all pages are prebuilt.
- **CMS:** Sanity (free plan) for anything a human edits (see Sanity). Businesses are **not** stored in Sanity at launch.
- **Business data:** JSON files from my Google Maps scraper, committed to the repo under `data/raw/`, normalized into `data/businesses.json` by a script.
- **Search index:** a small prebuilt JSON (states, cities, neighborhoods, ZIPs, aliases, coordinates) loaded by the client-side finder.
- **Daily publishing:** GitHub Action on a schedule that publishes the next batch, rebuilds, and deploys to Cloudflare Pages. A Sanity webhook also triggers a rebuild when content is published.

## URL structure (location first)

```
/                                   Home (search hero)
/{st}/                              State hub            /tx/
/{st}/{city}/                       City hub             /tx/austin/
/{st}/{city}/{hood}/                Neighborhood hub     /tx/austin/zilker/
/{service}/                         Service hub          /plumbers/
/{st}/{service}/                    State + service      /tx/plumbers/
/{st}/{city}/{service}/             City Top 10          /tx/austin/plumbers/
/{st}/{city}/{hood}/{service}/      Neighborhood Top 10  /tx/austin/zilker/plumbers/
/pro/{business-slug}/               Business page        /pro/hartwell-plumbing-austin-tx/
```

Service slugs: plumbers, electricians, hvac, roofers, landscapers, house-cleaners, painters, pest-control, garage-doors, movers. Slugs must never collide across levels.

## SEO rules (programmatic)

- **Ranking score:** `(rating × reviews + 4.3 × 60) / (reviews + 60)`, highest first.
- **City list** = top 10 businesses across the whole city. **Neighborhood list** = top 10 businesses *located in* that neighborhood.
- **Neighborhood list with fewer than 10 businesses:** still render the URL, but show the city's Top 10 with the note "There aren't 10 {service} based in {hood} yet, so here are the 10 best in all of {city}." Mark it `noindex, follow`, canonical to the city list, and leave it out of the sitemap until it reaches 10.
- **Business pages** exist only for businesses on at least one live list. Each business has **one** URL even if it appears on both a city and a neighborhood list; the page shows "Where it ranks".
- **Title format:** `10 Best {Service} in {Place}, {ST} ({Mon YYYY})`. The month comes from that list's **last-checked date** (when its data was last re-scraped), not today's date. Use the same date for the on-page "Last checked" line, `dateModified`, and sitemap `lastmod`.
- **Unique content per list:** the intro paragraph and FAQ answers are generated from that list's own numbers (average rating, total reviews, # open 24/7, most common services, years in business). Copy the 3 rotating intro templates and the FAQ set from the prototype.
- **Structured data:** BreadcrumbList on all pages; ItemList + FAQPage on lists; a LocalBusiness subtype (Plumber, Electrician, HVACBusiness, RoofingContractor, HousePainter, MovingCompany, else HomeAndConstructionBusiness) on business pages. **Do not** add `aggregateRating` (Google only allows review markup for reviews collected on our own site).
- One `<h1>` per page. On list pages the H1 must read as plain text to crawlers ("10 Best Plumbers in Zilker, Austin, TX") even though the service and place words are buttons.
- Sitemaps split per state plus a sitemap index; `robots.txt` pointing to it.
- Internal links on every page: breadcrumbs ("You are here"), the "Narrow it down" neighborhood chips, the same service in other cities in the state, and the footer (services + every state and city).
- Don't copy Google review text or Google-hosted photos. Store place IDs; re-scrape regularly.

## UX to replicate exactly (see prototype)

- **Home hero:** photo with headline "Find a great pro near you." and a search bar with two fields, **What do you need?** and **Where?**, plus **Search**. Each field has its own ✕ clear.
- **One popup for both steps**, a bottom sheet on phones and a centered window on desktop, with **← Back** and **✕ Close**. Esc and a backdrop click close it. Smooth open/close and slide between steps, respecting `prefers-reduced-motion`. Steps: service grid (photo tiles) → place search → (if a city or state was chosen) area step "Where in Austin?" with **All of Austin** first, then neighborhoods with ZIPs.
- **Place search:** forgiving (typos, ZIP prefixes, city aliases like "phx", "atl"); understands service words typed in the box ("roofer charlotte" → "Roofers in Charlotte, NC"); shows **Use my current location** (nearest neighborhood by coordinates, max 20 mi, with clear messages for blocked, failed or outside coverage), **Recent searches** (last 3), and **Popular cities**; highlights matched text; arrow keys + Enter.
- **Rule:** picking an option that completes the search runs it. Picture tiles, ✕ buttons and closing the popup never navigate.
- **Picture tiles** under the hero fill the service field (with a check, toggle off on second tap). When the hero bar scrolls out of view, a **floating bar** shows "{Service} in {Area} → Show the 10 best".
- **List page:** H1 with yellow tappable words (service, place) that open the popup; **Narrow it down** chips (All of {city} + neighborhoods, current one marked); one **Open now only** switch with "7 of 10 open now"; simple ranked rows (gold/silver/bronze medals 1–3, stars, open/closed label computed in the business's time zone, big **Call** button); below the list: About this list, "Compare all 10" table in a collapsible, FAQ, other cities.
- **Business page:** name, stars, open status, **Call / Copy number / Directions**, photo, hours, address, "Where it ranks", services, about.
- **Footer:** dark band with brand + "Find a pro", Services, Places (each state with its cities), How we rank, "Own a business?" contact, bottom bar with © and "Back to top".
- Remember the last search on the home page. Accessible: real buttons and links, focus states, labelled dialogs, 44px+ tap targets, no horizontal scroll at 390px.

## Data

My scraper turns Google Maps URLs into business records. **Ask me for a sample file before writing the importer.** Expect roughly: `place_id, name, category, address, city, state, zip, lat, lng, phone, website, rating, review_count, hours, maps_url`. The importer must:

1. Normalize fields and phone formats, and dedupe by `place_id`.
2. Map each business to a service (from category) and to a **neighborhood** (by ZIP from the Sanity neighborhood list first; fall back to nearest neighborhood centroid within the city by lat/lng).
3. Apply manual overrides from Sanity (hide, fix phone, own photo, custom description).
4. Track `published_at` and `last_checked` per business and per list.

**Daily publishing:** a queue publishes a fixed batch each day (I said "10 per day". **Ask me whether that means 10 businesses or 10 list pages per day.**). Only published items appear on pages; lists go live once they have 10 published businesses.

## Sanity (free plan: 10,000 documents)

Content types:
- `service`: name, slug, short hint ("Leaks and clogs"), photo + alt, FAQ wording, schema type.
- `state`, `city`, `neighborhood`: name, slug, abbreviation/area code, ZIPs, centroid lat/lng, aliases, intro text, photo, `enabled` toggle.
- `siteSettings`: brand, hero copy, How it works steps, footer copy, contact email.
- `businessOverride`: `place_id` reference + hide / phone fix / own photo / custom description.

Sanity is connected via the Sanity MCP if available; otherwise give me the CLI commands to create the project and deploy the schema.

## Milestones (stop after each)

1. **Plan:** read the prototype, propose the repo structure, data flow, and any questions (scraper sample, 10/day meaning, domain). Wait for my OK.
2. **Scaffold + design port:** Astro project, tokens, header/footer, home page with the search popup working on sample data. Give me the commands to run it locally.
3. **Data pipeline:** importer, ranking, neighborhood mapping, generated pages for all 9 page types on sample data, with the fallback/noindex rules.
4. **SEO layer:** titles, descriptions, canonicals, robots, structured data, sitemaps, internal links. Include a quick report of page counts per type.
5. **Sanity:** schemas, seed the 5 states / 15 cities / neighborhoods / 10 services, wire the build to read them, webhook for rebuilds.
6. **Daily publish + deploy:** GitHub Action schedule, Cloudflare Pages deploy, docs for secrets I must add.
7. **QA:** Lighthouse (aim 95+ on mobile), accessibility check, broken-link check, a phone-width pass on every page type.

Brand: **HomePros10** (logo: "HomePros" + "10" on a yellow tag). Domain: not decided yet; keep it in one config value.
