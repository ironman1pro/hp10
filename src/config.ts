// One place for site-wide settings.

/** Your domain, with https:// and no trailing slash. When you move to your own domain, change this
 *  and redirect housepros10.pages.dev to it (see README → Your domain). */
export const SITE_URL = 'https://homepros10.com';

export const BRAND = 'HomePros10';

/**
 * Forms run on Cloudflare: Turnstile (spam check) + a D1 database + functions/api/forms/. Setup: README -> Forms.
 * Paste the Turnstile *site* key here (it is public; the secret key goes in Cloudflare only). While it is empty, the
 * contact form keeps using Formspree and the free listing form stays hidden, so nothing breaks before the setup is done.
 */
export const TURNSTILE_SITE_KEY = '0x4AAAAAAHAWxDTCQcNzeDu6';
/** Only used while TURNSTILE_SITE_KEY is empty. */
export const FORMSPREE_FALLBACK = 'https://formspree.io/f/mnpvbekq';

/** Your social profile URLs (Facebook, Instagram, LinkedIn, X...). Helps Google and AI engines trust the brand. */
export const SOCIAL_PROFILES: string[] = [];

/**
 * true while the site runs on generated sample businesses.
 * Shows a "sample data" band, adds noindex to every page and blocks crawlers in robots.txt.
 * Set to false the day real scraped data goes in.
 */
export const SAMPLE_DATA = false;

/**
 * false = every page is noindex and robots.txt blocks crawlers (the site still works for visitors).
 * Turn on once SITE_URL is your real domain and that domain is connected in Cloudflare.
 */
export const ALLOW_INDEXING = true;

/**
 * Which page types search engines may index. false = the page still works for visitors but is noindex and left out of the sitemaps.
 * City Top 10s, city, state and service pages are always indexed. Turned off in Dec 2026: Google dropped the site after about
 * 4,700 near-identical pages went live at once. Turn one back on only when those pages have content of their own.
 */
export const INDEX_PAGES = {
  businesses: false, // /pro/... (a business with its own description, written in the admin, is indexed anyway)
  neighborhoods: false, // neighborhood pages and their Top 10s
  specialties: false, // drain cleaning, AC repair...
  h24: true, // 24-hour lists, when at least RULES.h24Different of the 10 aren't on the city's main Top 10
};

/** Google Search Console "HTML tag" verification code (just the content="..." value). Empty = no tag. */
export const GOOGLE_SITE_VERIFICATION = '';
/** Bing Webmaster Tools "HTML meta tag" code (msvalidate.01). Empty = no tag. */
export const BING_SITE_VERIFICATION = '';

/** true once the site may be indexed: real data and indexing allowed. */
export const INDEXABLE = !SAMPLE_DATA && ALLOW_INDEXING;

/** Show up to 5 Google Maps photos on business pages. A single business can be excluded in the admin (Fix a business → Hide photos). */
export const GOOGLE_PHOTOS = true;

/** Where the business photos are stored (Cloudflare R2 bucket, connected as a custom domain). See scripts/photos.ts. */
export const PHOTO_BASE = 'https://photos.homepros10.com';

/** City lists (e.g. Plumbers in Austin) go live as soon as they have 10 businesses, without waiting in the queue. */
export const CITY_LISTS_RIGHT_AWAY = true;

/** "Scan again" on the owners' page: how many times a week one business can be looked up again on Google (functions/api/forms/scan.ts). */
export const SCANS_PER_WEEK = 3;

/** Scrapes per day from the plan. Only matters for re-scraping cities that are already live: new ones follow the weekly limit set in the admin (src/lib/city-pace.ts). */
export const PLAN_PER_DAY = 4;

/** How many list pages the daily job publishes (expansion: neighborhood lists). */
export const LISTS_PER_DAY = 10;

/** IndexNow key (tells Bing and others about new pages instantly). The matching file is public/<key>.txt. */
export const INDEXNOW_KEY = 'df07e4ec98fa4a4f986a923dec3aef0f';

/** A business counts toward a neighborhood if its ZIP matches, or if it is this close (miles) to the neighborhood center. */
export const HOOD_RADIUS_MILES = 1.5;

/** The weekly update runs once a week (Tuesday, UTC) and re-checks every business on the site.
 *  Search engines are told about the pages that changed after it. */
export const CHECK_DAYS = [2]; // days of the week (0 = Sunday), must match the schedule in .github/workflows/check.yml

/** Pause switch: false = the jobs don't tell Google or Bing about anything (the site itself is unaffected). */
export const NOTIFY_SEARCH_ENGINES = true;

/** Neighborhood lists ("Best plumbers near Zilker"): businesses within RULES.hoodMiles of the neighborhood, closer ones ranked a little higher. */
export const HOODS_LIVE = true;

/**
 * When a list may go live ("candidates" = businesses we compared, after the accuracy checks).
 * Only cities with a "tier" in data/config/places.json can go live ("big" or "small", set once the city is deep-scraped).
 */
export const RULES = {
  bigCity: 40, // city list in a big city
  smallCity: 20, // city list in a small city (the floor: never below 20)
  spec: 25, // specialty list (drain cleaning, AC repair...)
  h24: 25, // 24-hour list: businesses open 24/7
  strongMin: 30, // quality exception: 30-39 candidates is enough when all 10 on the list are strong
  strongRating: 4.5,
  strongReviews: 25,
  floor: 20, // a live list stays live while it has at least this many candidates
  minReviews: 10, // a business needs this many Google reviews to make a Top 10
  maxMiles: 25, // a business must be this close to the city center
  hood: 30, // neighborhood list: businesses compared within hoodMiles
  hoodMiles: 5,
  hoodNearBonus: 0.04, // score bonus per mile closer, so each neighborhood gets its own Top 10
  hoodDifferent: 5, // at least this many of the 10 must differ from the city's Top 10 (no near-copies)
  h24Different: 4, // a 24-hour list is indexed only when 4+ of its 10 aren't on the city's Top 10
  specDifferent: 4, // a specialty list (drain cleaning...) needs 4+ businesses not on the city's Top 10, or it's a near-copy
};

/** Year shown in page titles ("10 Best Plumbers in Dallas, TX (2027)"). From November on it's next year, like most "best of" lists. */
export const titleYear = (d = new Date()) => d.getUTCFullYear() + (d.getUTCMonth() >= 10 ? 1 : 0);
