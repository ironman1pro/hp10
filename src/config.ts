// One place for site-wide settings.

/** Your domain, with https:// and no trailing slash. When you move to your own domain, change this
 *  and redirect housepros10.pages.dev to it (see README → Your domain). */
export const SITE_URL = 'https://homepros10.com';

export const BRAND = 'HomePros10';

/** Contact form endpoint (Formspree). Free plan: 50 messages a month. */
export const CONTACT_FORM = 'https://formspree.io/f/mbggprgp';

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
export const ALLOW_INDEXING = false;

/** Google Search Console "HTML tag" verification code (just the content="..." value). Empty = no tag. */
export const GOOGLE_SITE_VERIFICATION = '';
/** Bing Webmaster Tools "HTML meta tag" code (msvalidate.01). Empty = no tag. */
export const BING_SITE_VERIFICATION = '';

/** true once the site may be indexed: real data and indexing allowed. */
export const INDEXABLE = !SAMPLE_DATA && ALLOW_INDEXING;

/** Show up to 5 Google Maps photos on business pages. A single business can be excluded in the admin (Fix a business → Hide photos). */
export const GOOGLE_PHOTOS = true;

/** City lists (e.g. Plumbers in Austin) go live as soon as they have 10 businesses, without waiting in the queue. */
export const CITY_LISTS_RIGHT_AWAY = true;

/** How many list pages the daily job publishes (expansion: neighborhood lists). */
export const LISTS_PER_DAY = 10;

/** IndexNow key (tells Bing and others about new pages instantly). The matching file is public/<key>.txt. */
export const INDEXNOW_KEY = 'df07e4ec98fa4a4f986a923dec3aef0f';

/** A business counts toward a neighborhood if its ZIP matches, or if it is this close (miles) to the neighborhood center. */
export const HOOD_RADIUS_MILES = 1.5;
