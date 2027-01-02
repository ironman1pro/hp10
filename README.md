# HomePros10

The 10 best home service businesses in each city and neighborhood, ranked by Google rating weighted by review count.
Static site built with Astro and hosted on Cloudflare Pages (free plan).

## How it works

**Page types that appear on their own when the data supports them:**
- City and neighborhood Top 10s (10+ businesses).
- **24-hour Top 10** (`/tx/austin/plumbers/24-hour/`) for plumbers, electricians, HVAC and garage doors, once 10+ in the city are open 24/7.
- **Specialty Top 10s** (`/tx/austin/plumbers/drain-cleaning/`, `/tx/austin/hvac/ac-repair/`...) from Google categories, defined in `SPECIALTIES` in `src/data/services.ts`. Live once 10+ businesses qualify; published through the daily queue (before neighborhoods). Scrapes search each specialty too (the "Also search specialties" option).
- **City pages** show "Top picks" (the #1 for each service) and links to specialty and 24-hour lists. `/sitemap/` lists every live page.
- **Suburbs:** when a scrape finds businesses in a town we don't cover yet (Round Rock, Cedar Park...), the town is added to `data/config/places.json` automatically. Its lists go live once it has 10 per service. Scrape it by name to fill it.
- **Rank history:** `data/rank-history.json` stores each list's order whenever it changes. After a month, rows show "New this month", "↑ 2 this month" and "#1 since …".
- **Retired URLs** (a business that drops off, a list that falls below 10) are 301-redirected to the closest live page (`data/url-history.json`).


```
Scrape a city (button)  ->  data/raw/  ->  import (clean, rank)  ->  publish that city's lists  ->  Cloudflare rebuilds the site
```

- **Lists go live only with 10 businesses.** Neighborhood lists with fewer than 10 don't get a page, a link or a sitemap entry, so nothing thin is ever published.
- **Hubs appear automatically.** A city, neighborhood, state or service page appears once it has at least one live list.
- **One URL per business** at `/pro/<name>-<city>-<st>/`, only while the business is on a live list.

## Run it on your computer

```bash
cd homepros10
npm install
npm run dev
```

Open http://localhost:4321. To build the full site like Cloudflare does: `npm run build`, then `npm run preview`.

## The repo is public

GitHub's running time is free and unlimited in a public repo, so `PUBLIC_REPO = true` in `scripts/usage.mjs`. **Never put a password, token or
key in a file**: they belong in Cloudflare (Settings → Variables and Secrets) and GitHub (Settings → Secrets). Messages and owners' email
addresses are kept in the Cloudflare database, never here. The website never names the repo. If you make it private later, set
`PUBLIC_REPO = false`: a private repo has 2,000 free minutes a month, and the jobs then hold back in time.

## Put it online (Cloudflare Pages, free)

1. In Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**, then pick this GitHub repo.
2. Settings: production branch = the branch you deploy (e.g. `main`), framework preset **Astro**, build command `npm run build`, output folder `dist`.
3. Click **Save and Deploy**. Every push to that branch now rebuilds the site. The automatic jobs push commits (weekly, plus city scrapes), so the site updates by itself.
4. Add your domain under the project's **Custom domains** tab, and put the domain in `SITE_URL` in `src/config.ts`.
5. In Cloudflare, go to **Security → Bots** for your domain and make sure AI crawlers are **not** blocked. New domains often block them by default, and that keeps you out of ChatGPT, Claude and Perplexity answers.

## New cities: a weekly limit

`data/scrape-plan.json` is the line of cities. How many go live a week is set in **Admin → Cities → New cities per week** (0 to 7, saved in
`data/settings.json`; 0 pauses new cities). The limit is exact: never more than that many in any 7 days in a row, spread out over the
week. The rule lives in `src/lib/city-pace.ts`, reads the real go-live dates from `data/publish-state.json`, and covers every way in: the
nightly job, **Start now** in the admin and the GitHub buttons. A city scraped by hand too early waits and is released by the nightly
job on its day. Updating a live city is not held back. 1 a week is the safe choice while the site recovers in Google.

## The buttons (GitHub → Actions tab)

| Button | What it does |
|---|---|
| **Scrape a city → Run workflow** | Enter a state and city (new cities are added automatically). It scrapes Google Maps with [gosom/google-maps-scraper](https://github.com/gosom/google-maps-scraper), keeps only the fields we use (no review text, no photos), ranks everything and commits it. New lists join the queue. |
| **Publish lists** | By hand only. New lists normally go live with their city (the city scrape publishes all of them). |
| **Scrape plan** | Runs every night by itself: scrapes the next city when its turn has come. |
| **Listings (new and scanned again)** | Runs by itself as soon as a request comes in from `/add-business/` or `/update-business/`. Every hour it also picks up what is left over and rebuilds the site when new pages wait for it. |

**Automatic jobs:** the weekly update (Tuesday), the nightly scrape plan and the hourly listings check (both stop right away when nothing is waiting). Broken photos fall back in the browser.

**Weekly update** (`.github/workflows/check.yml`, `scripts/check.ts`): every Tuesday (UTC) every business on the site is
looked up on its own Google Maps listing (by place ID, no searching). The businesses are split into 10 parts that run
on 10 machines at the same time (about 20 minutes); anything that fails is tried again on the same machine, and anything
still missing once more on a fresh machine. It updates rating, reviews, phone, hours, name and category in
`data/checks.json`, which the import applies: lists re-rank, closed businesses drop out and the next one moves up, and
"Last checked" dates are real. **It never adds lists or pages**; only a new city does. Accuracy rules:
- a result counts only if it's the same Google listing (same place ID) and its data is complete; otherwise the business
  keeps its current data and goes first next week;
- "permanently closed" must be seen twice, 5+ days apart, before a business is removed; "temporarily closed" never
  removes; if an unusual number say "closed" at once (a Google glitch), closures are ignored that week;
- a live list stays live while it keeps 20+ businesses compared (24-hour lists: 10 open 24/7); otherwise its URL
  redirects to the closest live page.
Afterwards Google and Bing hear about the pages that really changed. Each part's log shows a progress line every
minute. Cost: roughly 300-400 GitHub minutes a month; if a month's minutes run short it checks fewer (oldest first)
and catches up the next week.

New states need one entry in `data/config/places.json` (name, abbreviation, slug, time zone) before you can scrape them.
Neighborhoods are optional: add them to a city in that file (name, slug, ZIPs, center lat/lng). They show up once they reach 10 businesses for a service.
The order of cities in that file is the publishing order, so put the biggest first.

If Google blocks the scraper on GitHub's servers, run it on your own computer instead (with Docker installed):

```bash
cd homepros10
npx tsx scripts/queries.ts --state TX --city "San Antonio"
docker run --rm -v "$PWD/queries.txt:/queries.txt:ro" -v "$PWD/out:/out" gosom/google-maps-scraper -input /queries.txt -results /out/results.json -json -depth 5 -exit-on-inactivity 3m
npx tsx scripts/ingest.ts out/results.json tx-san-antonio
npm run import
```

Then commit and push the `data/` folder.

## Business photos (Cloudflare R2)

Google's photo links stop working a short time after a scrape, so the site keeps its own copies.
Right after every scrape, weekly update and "Add a business" run, `scripts/photos.ts` downloads each business's photos
(up to 5), makes three WebP sizes (1200, 800 and 320 px wide) and uploads them to the R2 bucket `homepros10-photos`,
which is served at `https://photos.homepros10.com` (`PHOTO_BASE` in `src/config.ts`).
`data/photos.json` records what is stored; pages only show those photos, anything else shows the stock photo for its trade.

- **When:** a business gets photos as soon as it has none; after that they're refreshed about every 90 days (spread over 4 weeks).
  The weekly update is the safety net: anything a scrape couldn't store is filled in the next Tuesday.
- **Never lost:** new photos replace old ones only after all of them uploaded. A failed download keeps what's there.
- **Setup (done once):** GitHub repo → Settings → Secrets and variables → Actions: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
  `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`. Without them the jobs skip photos (no error) and pages show stock photos.

**Homepage photos** are real photos from listed businesses, chosen by hand in `data/homepage-photos.json` (hero and service
tiles). Those businesses' photos are left out of the 90-day refresh so a chosen photo never changes by itself. The pictures in
`public/images/` are only a fallback for businesses without a photo.

## Add a business from Google Maps

Admin → Businesses → **Add business** → paste its Google Maps link (or type its name and city). The service is detected
from its Google category unless you pick one. This starts the **Add a business** job (`.github/workflows/add-business.yml`,
`scripts/add-business.ts`): it looks the business up on Google Maps, saves it, stores its photos and gives it its own page
in about 15 minutes. The page shows even if it isn't on a Top 10 (then it's a plain listing, no rank), and the weekly update
keeps it fresh like every other business. Added businesses are listed in `data/added-businesses.json`. To take one off the
site, use **Remove** in the admin. Adding that business again, from the admin or from `/add-business/`, brings it back. Use **Block** for an owner takedown, spam, or a quality hold: those stay off until someone restores them in the admin. Any US business in one of the 10 trades with a phone number on Google can be added, in any state (`src/data/states.ts`). Top 10 lists are still only made for the cities you add.

## Admin page (`/admin/`)

Four parts, protected by a password that only lives in Cloudflare (10 wrong tries lock an address out for 15 minutes once the forms database is connected):

- **Overview:** new messages, free listings, the next new city, the weekly update and recent jobs.
- **Inbox:** contact messages (reply by email, mark done, spam, delete) and what became of each free listing request.
- **Cities:** how many new cities go live a week, what's coming up with exact dates, add cities, and every live city.
- **Businesses:** search and filter, **Edit** (phone, description, hide photos), **Remove** (the next business moves up;
  **Restore** brings it back), **Block** (stays off if someone tries to add it again) and **Add business**.

Everything else (scrapes and publishing) runs by itself from GitHub → Actions.

**One-time setup:**

1. **GitHub token.** Go to GitHub → Settings → Developer settings → Fine-grained tokens → **Generate new token**.
   - Repository access: **Only select repositories** → `hp10`.
   - Permissions: **Actions: Read and write**, **Contents: Read and write**.
   - Copy the token.
2. **Pick an admin password** of at least 16 characters. A password manager can generate one.
3. **Cloudflare Pages settings.** Go to your project → **Settings → Variables and Secrets** (Production) and add both as type **Secret**:
   - `GITHUB_TOKEN`: the token from step 1
   - `ADMIN_PASSWORD`: your password
4. Redeploy once (Deployments → latest → ⋯ → **Retry deployment**).
5. Open `/admin/` and log in. You stay logged in for 7 days on that browser. **Log out** is at the top of the admin page.

If `ADMIN_PASSWORD` is missing or shorter than 16 characters, the admin stays locked. Changing the password signs out every browser.

**Cloudflare usage stays tiny.** Only `/admin/*`, `/api/admin/*`, `/api/forms/*` and `/api/jobs/*` run code (see `public/_routes.json`); every public page is a plain static file and uses no function requests. Opening the admin makes 1 data request, the Inbox 1 more, and nothing refreshes by itself. The one thing to keep an eye on is builds: each **Save** in "Fix a business" makes a commit, and every commit triggers a site build. The free plan allows 500 builds a month; the automatic jobs use about 20. So group several fixes together if you're making many changes in one day.

## Business owners' page and forms

**Badges.** Every business that was added one by one has a badge file of its own (`/badges/my/<page>/dark.svg`), redrawn with every build. It turns
from Featured into Top 10, and back, by itself on the business's website. Businesses found by a city scrape share one badge per Top 10 list.

Owners do everything themselves on two pages: **`/add-business/`** (one short form, `src/client/add.ts`) and **`/update-business/`** (find your
page, see what customers see, copy the latest details from Google, get the badge, `src/client/update.ts`). Both show the progress of a request the
same way (`src/client/progress.ts`), and each request has its own link (`?id=`). The old `/free-listing/` forwards to them. `/contact/` keeps a short
support form for the rest.

**Example page photos** (`public/images/example/`): real photos from Unsplash (free license), no AI images. Website work is never part of AI visibility: the calculator only notes it for a separate quote.

**Premium listing promise**: "Content based on what your customers search for" means every page is written from real keyword data for that business's services and area. Look it up before writing.

**Package orders are never dropped** (`functions/api/forms/contact.ts`, `data-must` in `src/client/forms.ts`): they are saved even when the spam check fails (marked, a few a day per person), retried when the connection drops,
sent when the page is closed early, and emailed when the database is down. After a payment the page sends a second message, "PAID Premium listing", with Whop's payment number. Whop's own list of payments is the final word: compare them now and then.

**Packages** (`/for-business/`, `src/client/packages.ts`): free listing, Premium listing (code name `growth`: one AI-optimized page, one time, promised within 48 hours) and AI visibility (monthly, with a price calculator: $300 per extra city; an extra service is $50 with one city and $25 more for every other city). All prices
are in `src/lib/packages.ts`. Requests arrive in the admin inbox as "AI visibility request" and "Premium listing request"; nothing is charged on the site until `PREMIUM_PLAN` in `src/lib/packages.ts` holds the Whop plan ID. Then the Premium listing form goes on to Whop's checkout inside the same pop-up (`src/client/pay.ts`, Whop Elements). The request still lands in the inbox first: check on Whop that it is paid before starting.
How AI visibility works: `/for-business/ai-visibility/` (only promise there what every customer really gets each month). A made-up free listing: `/for-business/free-example/`, built with the same template as the real ones, without business schema and with buttons that do nothing.

That page has a guided tour (`src/client/tour.ts`): change a step there when you change the part it points to.

The page to show owners what the Premium listing gives them: `/for-business/example/` (a made-up business; its schema is shown, not published). Every Premium listing page must be
written only from that business's own website, reviews, photos and note. Never guess how it works inside (who answers the phone, how soon they come, who does the job): if it isn't written online or in the note, leave it out. A sentence that would fit another business is left out: near-identical pages can hurt the whole site.

**Scan again** (`functions/api/forms/scan.ts`): owners change their details on Google, then ask for a fresh scan. Each business gets 3 in any
7 days (`SCANS_PER_WEEK` in `src/config.ts`); scans Google didn't answer don't count. A scan updates name, phone, hours, website, rating,
review count and photos, with the same safety rules as the weekly update (`scripts/check.ts`). Nothing typed by a visitor reaches a page, so no
proof of ownership is needed. New listings and scans share the same job. There is no daily cap on starts.

The forms run on Cloudflare only: a Pages Function receives the form, **Turnstile** checks the sender is a person, and a **D1** database
keeps the messages. Until step 4 is done, the contact page keeps using Formspree, and adding and scanning stay hidden.

1. **Database.** Cloudflare → Storage & Databases → D1 → Create, name it `homepros10-forms`. Then the Pages project → Settings →
   Bindings → Add → D1 database, variable name `DB`. The tables create themselves.
2. **Turnstile.** Cloudflare → Turnstile → Add widget, hostname `homepros10.com`, mode Managed. In the Pages project add the *secret*
   key as a Secret named `TURNSTILE_SECRET`.
3. **Job key.** Make a random password of at least 32 characters. Add it as `JOBS_KEY` in two places: a Secret in the Pages project, and
   GitHub → Settings → Secrets and variables → Actions.
4. **Turn it on.** Put the Turnstile *site* key (it's public) in `TURNSTILE_SITE_KEY` in `src/config.ts` and push.

**Email for each message (optional, free).** In Cloudflare: Email Service → Email Routing → Destination addresses: add and confirm your address.
Email Service → Email Sending → Onboard Domain: `homepros10.com`. Create an API token with only *Email Sending: Edit*. Then add to the Pages
project: `EMAIL_TO` (your address), `CF_ACCOUNT_ID`, and `EMAIL_TOKEN` (as a Secret), and redeploy. Messages are always kept in the admin inbox too.

**Against spam:** Turnstile checked on the server, a hidden trap field, requests only from our own pages, a size limit, daily limits per
visitor and in total, no double sends, and link-filled messages go to Spam. Visitor addresses are never stored, only a daily scrambled
code. Messages are deleted after 180 days, spam after 30.

**Adding a business, step by step** (`.github/workflows/listings.yml`, `scripts/listing-requests.ts`, `scripts/add-business.ts`):
1. The owner pastes a Google Maps link, says how they work, picks cities or whole states (`data/config/us-cities.json`, about 34,000 cities: GeoNames, CC BY 4.0, and USPS names) and leaves an email. Limits: 10 a day per person, 300 a day in total.
2. The job looks the business up on Google (up to 20 at once). Everything on the page comes from there; nothing typed by a visitor is shown.
3. If the link fits several businesses, the owner taps theirs ("Which one is yours?"). If Google shows no address, that's fine: the city is the picked one closest to Google's map point. Such a business gets its own page but never ranks in a Top 10 (`noAddress`), because Google doesn't confirm its city.
4. Nearly all go live by themselves. A person looks first only when something doesn't add up (`src/lib/listing-checks.ts`): the phone belongs to a business with another name, Google's map point is over 200 miles from where they say they work, or the business or its phone was blocked before. Those wait in the admin under **Inbox → New businesses** (Approve, Reject, Block). Few or no reviews is never a reason.
5. The finished page is stored in the D1 database and shows at once at `/new/<page>/` (`functions/new/[slug].ts`), with the same content and search tags as the final page. Its address for search engines is `/pro/<page>/` from the start, and `/new/` forwards there as soon as the site is rebuilt.

**Fewer builds.** Cloudflare builds the whole site for every commit, 500 a month on the free plan. Listing commits start with `[CF-Pages-Skip]` unless the
last build is 3 hours old, and the hourly run starts a build when something waits (`scripts/build-now.mjs`): 8 a day at most, and none when nothing is new.

**Search engines are never turned away by accident.** Every build ends with `scripts/seo-check.ts`: if a page that should be found says noindex or nofollow, has no
title, description or heading, or a wrong canonical, the build fails and Cloudflare keeps the last good version. The titles and tags of every page
are written in one place, `src/lib/shell.ts`.

**Night start on time.** Pages cannot run a cron. After this is merged, create the Worker once:
1. From the repo: `npx wrangler deploy --config workers/wrangler.toml` (or paste `workers/listings-cron.js` into a new Worker named `homepros10-listings-cron`).
2. Worker → Settings → Variables and Secrets: add secret `JOBS_KEY`, the same value as the Pages secret.
3. Confirm the cron `23 6 * * *` is listed under the Worker's Triggers. It calls `https://homepros10.com/api/jobs/nightly`.
Until that Worker exists, the GitHub schedule still starts the night run, often late. A link back is always optional
and never changes a ranking: Google treats required links as link spam.

## Your domain: homepros10.com

> **Status:** not connected yet, so `ALLOW_INDEXING = false` in `src/config.ts` (search engines blocked, IndexNow off).
> When the domain shows the site: set `ALLOW_INDEXING = true`, push, then submit the sitemap in Search Console and Bing.

The site uses `SITE_URL = 'https://homepros10.com'` in `src/config.ts` for canonical links, sitemaps and structured data. To make it work:

1. **Connect the domain.** In Cloudflare go to **Workers & Pages → housepros10 → Custom domains → Set up a custom domain**, and enter `homepros10.com`. If the domain's DNS is on Cloudflare this takes a minute; otherwise follow the DNS record Cloudflare shows you. Repeat for `www.homepros10.com`.
2. **Send pages.dev visitors to the real domain**, so Google only sees one copy of the site. In Cloudflare: **Bulk Redirects → Create a list** with one URL redirect from `housepros10.pages.dev` to `https://homepros10.com`, status **301**, with **Preserve query string**, **Subpath matching** and **Preserve path suffix** turned on. Then **Create a Bulk Redirect rule** that uses that list. This is free.
3. Check: opening `https://housepros10.pages.dev/tx/austin/plumbers/` should land on `https://homepros10.com/tx/austin/plumbers/`.

## Real data and indexing

- `SAMPLE_DATA = false`: the site shows only real scraped businesses, and the daily queue publishes 10 lists a day.
- `ALLOW_INDEXING = true`: search engines and AI crawlers are allowed (`robots.txt`, no `noindex`), and IndexNow pings Bing about new pages.
- To regenerate sample data for local testing only: `npm run sample` (don't commit it).

## After launch

- **Google Search Console:** add the domain and submit `https://homepros10.com/sitemap.xml`.
- **Bing Webmaster Tools:** import from Search Console (one click). Bing powers ChatGPT search.
- Get a few real links to the site, for example social profiles and local business directories.

## Launch rules (what goes live)

- **Only deep-scraped cities** go live: they have `"tier": "big"` or `"small"` in `data/config/places.json`.
  Other towns stay in the data but hidden.
- **Neighborhood lists** ("near Zilker"): every business of the trade within 5 miles, closer ones ranked a little
  higher; live when 30+ are compared and at least 5 of the 10 differ from the city list (`RULES` in `src/config.ts`).
- **Specialty lists** (drain cleaning, AC repair...): need 4+ of their 10 businesses that aren't on the city's main
  Top 10, so they're never near-copies of it.
- **Minimum businesses compared** (`RULES` in `src/config.ts`): 40 for big cities, 20 for small cities, 25 for
  specialty lists and 24-hour lists. 30-39 is enough when all 10 have 4.5+ stars and 25+ reviews.
  A live list stays live while it keeps 20, so pages don't come and go.
- **Accuracy checks** (every build): the main Google category must be the trade, one spot per business
  (same phone, website or brand), 10+ reviews to make a Top 10, within 25 miles of the city center.
- **Closed businesses** are removed only when Google's newest data says closed. A business our searches
  miss is kept with its last data and "Checked" date.
- **GitHub minutes:** every job adds its minutes to `data/usage.json`. At 1,800 of 2,000 a month, the
  nightly scrape plan waits until next month. Manual runs always go through.

## Share images

Branded 1200x630 cards for social links live in `public/share/` (city lists, cities, trades, home). Each page picks
its card automatically; a list without its own card uses its trade card. After adding cities, make the new ones with
`npx tsx scripts/share-cards.ts` (only missing cards are made) and commit `public/share/`.

## Data page

`/data/` and `/data/home-pros-by-city.csv` are calculated from the site's own data on every build (`pData` in `src/lib/render.ts`). Nothing is written by hand.

## Which pages search engines may index

`INDEX_PAGES` in `src/config.ts`. City Top 10s, city, state and service pages, business pages (`/pro/`), neighborhood pages and specialty lists are indexed.
A city's 24-hour list is indexed when at least 4 of its 10 aren't on the main Top 10; nearer copies stay `noindex` and out of the sitemaps.

## Indexing (automatic)

Nothing to do by hand once Search Console and Bing are set up.

- **Sitemaps** (`/sitemap.xml` (same as `/sitemap-index.xml`), one file per state plus one per state for business pages) list only live pages.
  Each `<lastmod>` is the page's last **real** change: a list changes when it goes live, when its top 10 or their order
  changes, or when one of its businesses gets a new name, phone, hours, website or category. New ratings and review
  counts alone don't move it, so Google keeps trusting our dates. Business pages change when their details or their own
  rank change. The same date goes into each page's `dateModified`.
- **After every automatic job** (the weekly update on Tuesday, and city scrapes) `scripts/ping.ts` finds the pages
  that changed today, waits for Cloudflare to deploy them, sends them to Bing and others through IndexNow, and
  resubmits the sitemap to Google through the Search Console API.
- **Google setup (once, optional but recommended):** in Google Cloud create a service account and a JSON key; in Search
  Console add the service account's email as a user (Owner) of the `homepros10.com` property; in GitHub → Settings →
  Secrets → Actions add the whole JSON key as `GSC_SERVICE_ACCOUNT`. Without it, Google still reads the sitemap on its own.
- Later: a daily report of indexed pages, clicks and positions on the admin page (URL Inspection and Search Analytics APIs).

## Useful commands

| Command | What it does |
|---|---|
| `npm run import` | `data/raw/` → `data/businesses.json` (shows categories it couldn't map) |
| `npm run report` | Page counts per type, queue size, hidden neighborhood lists |
| `npm run publish-lists` | Publish the next batch by hand (`-- --count 25` for more) |
| `npm run sample` | Regenerate the sample data |
| `npx tsx --test tests/*.test.ts` | Check the city limit, the forms and the admin login |

## Fixing a business

Edit `data/overrides.json`, keyed by Google place ID:

```json
{ "ChIJ...": { "hide": true, "off": "admin" } }
{ "ChIJ...": { "hide": true, "off": "block" } }
{ "ChIJ...": { "phone": "(512) 555-0100", "description": "Our own words about them", "photo": "/images/biz/their-photo.webp" } }
```

## Where things are

| Path | What |
|---|---|
| `src/config.ts` | Domain, sample mode, lists per day |
| `src/data/services.ts` | The 10 services, their photos, and which Google categories map to each |
| `data/config/places.json` | States, cities, neighborhoods |
| `src/lib/model.ts` | Ranking and the "what is live" rules |
| `src/lib/render.ts` | All page templates, titles, descriptions, structured data |
| `src/client/finder.ts` | The search popup and other browser code |
| `homepros10-prototype/` | The original design prototype (not deployed) |
