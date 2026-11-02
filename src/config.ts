// One place for site-wide settings.

/** Your domain, with https:// and no trailing slash. Change this once the domain is bought. */
export const SITE_URL = 'https://homepros10.com';

export const BRAND = 'HomePros10';

/**
 * true while the site runs on generated sample businesses.
 * Shows a "sample data" band, adds noindex to every page and blocks crawlers in robots.txt.
 * Set to false the day real scraped data goes in.
 */
export const SAMPLE_DATA = true;

/**
 * false = every page is noindex and robots.txt blocks crawlers (the site still works for visitors).
 * Turn on once SITE_URL is your real domain and that domain is connected in Cloudflare.
 */
export const ALLOW_INDEXING = false;

/** true once the site may be indexed: real data and indexing allowed. */
export const INDEXABLE = !SAMPLE_DATA && ALLOW_INDEXING;

/** How many list pages the daily job publishes. */
export const LISTS_PER_DAY = 10;

/** IndexNow key (tells Bing and others about new pages instantly). The matching file is public/<key>.txt. */
export const INDEXNOW_KEY = 'df07e4ec98fa4a4f986a923dec3aef0f';

/** A business counts toward a neighborhood if its ZIP matches, or if it is this close (miles) to the neighborhood center. */
export const HOOD_RADIUS_MILES = 1.5;
