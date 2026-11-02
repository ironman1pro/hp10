// One place for site-wide settings.

/** Your domain, with https:// and no trailing slash. When you move to your own domain, change this
 *  and redirect housepros10.pages.dev to it (see README → Moving to your own domain). */
export const SITE_URL = 'https://housepros10.pages.dev';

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
export const ALLOW_INDEXING = true;

/** Google Search Console "HTML tag" verification code (just the content="..." value). Empty = no tag. */
export const GOOGLE_SITE_VERIFICATION = '';
/** Bing Webmaster Tools "HTML meta tag" code (msvalidate.01). Empty = no tag. */
export const BING_SITE_VERIFICATION = '';

/** true once the site may be indexed: real data and indexing allowed. */
export const INDEXABLE = !SAMPLE_DATA && ALLOW_INDEXING;

/** How many list pages the daily job publishes. */
export const LISTS_PER_DAY = 10;

/** IndexNow key (tells Bing and others about new pages instantly). The matching file is public/<key>.txt. */
export const INDEXNOW_KEY = 'df07e4ec98fa4a4f986a923dec3aef0f';

/** A business counts toward a neighborhood if its ZIP matches, or if it is this close (miles) to the neighborhood center. */
export const HOOD_RADIUS_MILES = 1.5;
