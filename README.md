# HomePros10

The 10 best home service businesses in each city and neighborhood, ranked by Google rating weighted by review count.
Static site built with Astro and hosted on Cloudflare Pages (free plan).

## How it works

```
Scrape a city (button)  ->  data/raw/  ->  import (clean, rank)  ->  queue  ->  Daily publish (10 lists a day)  ->  Cloudflare rebuilds the site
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

## Put it online (Cloudflare Pages, free)

1. In Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**, then pick this GitHub repo.
2. Settings: production branch = the branch you deploy (e.g. `main`), framework preset **Astro**, build command `npm run build`, output folder `dist`.
3. Click **Save and Deploy**. Every push to that branch now rebuilds the site. The daily publish job pushes a commit each day, so the site updates by itself.
4. Add your domain under the project's **Custom domains** tab, and put the domain in `SITE_URL` in `src/config.ts`.
5. In Cloudflare, go to **Security → Bots** for your domain and make sure AI crawlers are **not** blocked. New domains often block them by default, and that keeps you out of ChatGPT, Claude and Perplexity answers.

## The buttons (GitHub → Actions tab)

| Button | What it does |
|---|---|
| **Scrape a city → Run workflow** | Enter a state and city (new cities are added automatically). It scrapes Google Maps with [gosom/google-maps-scraper](https://github.com/gosom/google-maps-scraper), keeps only the fields we use (no review text, no photos), ranks everything and commits it. New lists join the queue. Leave the city empty to refresh the city with the oldest data. |
| **Daily publish** | Runs every day by itself and publishes the next 10 lists. **Run workflow** publishes a batch right away. Afterwards it sends the new URLs to Bing via IndexNow. |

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

## Admin page (`/admin/`)

Scrape a city, publish now, see recent jobs, and fix a business, all from the site. It's protected by Cloudflare Access, so only your email can open it.

**One-time setup:**

1. **GitHub token.** Go to GitHub → Settings → Developer settings → Fine-grained tokens → **Generate new token**.
   - Repository access: **Only select repositories** → `housepros10`.
   - Permissions: **Actions: Read and write**, **Contents: Read and write**. Leave everything else as "No access".
   - Copy the token.
2. **Cloudflare Access.** In Cloudflare, open **Zero Trust**. The free plan covers up to 50 users; pick a team name if asked.
   - Go to **Access → Applications → Add an application → Self-hosted**.
   - Add two destinations: `housepros10.pages.dev` with path `admin`, and `housepros10.pages.dev` with path `api/admin`. Add the same two for your own domain once you have one.
   - Policy: **Allow**, Include → **Emails** → your email.
   - Save. Then open the application and copy its **Application Audience (AUD) Tag**. Your team domain is shown under Settings, e.g. `yourteam.cloudflareaccess.com`.
3. **Cloudflare Pages settings.** Go to your project → **Settings → Variables and Secrets** (Production) and add:
   - `GITHUB_TOKEN`: the token from step 1. Use **Encrypt**.
   - `ACCESS_TEAM_DOMAIN`: e.g. `yourteam.cloudflareaccess.com`
   - `ACCESS_AUD`: the AUD tag from step 2
4. Redeploy once (Deployments → latest → **Retry deployment**) so the settings take effect.

If any of these are missing, the admin buttons refuse every request. They never run unprotected.

**Cloudflare usage stays tiny.** Only `/api/admin/*` runs code (see `public/_routes.json`); every public page is a plain static file and uses no function requests. The free plan allows 100,000 function requests a day, and the admin page uses a few per click. Job status refreshes every 30 seconds only while a job is running and the tab is open. The one thing to keep an eye on is builds: each **Save** in "Fix a business" makes a commit, and every commit triggers a site build. The free plan allows 500 builds a month; the daily publish uses about 30. So group several fixes together if you're making many changes in one day.

## Going live with real data (one time)

The site starts in **sample mode**: fake businesses, a "sample data" band, `noindex` on every page and `robots.txt` blocking all crawlers.

1. Run **Scrape a city** for each city you want to start with.
2. Delete the sample file `data/raw/2026-11-01-sample.jsonl` and run `npm run import`. Or simply run the scrape and then remove the sample file in the same commit.
3. In `src/config.ts`, set `SAMPLE_DATA = false` and set `SITE_URL` to your domain.
4. Commit and push. From then on the queue publishes 10 lists a day.
5. Optional: uncomment the `schedule` in `.github/workflows/scrape.yml` so the oldest city is re-scraped every day.

## After launch

- **Google Search Console:** add the domain and submit `https://yourdomain.com/sitemap-index.xml`.
- **Bing Webmaster Tools:** import from Search Console (one click). Bing powers ChatGPT search.
- Get a few real links to the site, for example social profiles and local business directories.

## Useful commands

| Command | What it does |
|---|---|
| `npm run import` | `data/raw/` → `data/businesses.json` (shows categories it couldn't map) |
| `npm run report` | Page counts per type, queue size, hidden neighborhood lists |
| `npm run publish-lists` | Publish the next batch by hand (`-- --count 25` for more) |
| `npm run sample` | Regenerate the sample data |

## Fixing a business

Edit `data/overrides.json`, keyed by Google place ID:

```json
{ "ChIJ...": { "hide": true } }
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
