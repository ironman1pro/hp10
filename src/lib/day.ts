// "Today" for dates the site shows and stores (Checked on, Updated on, sitemap dates): the calendar day in
// US Central time. The scripts run on servers on UTC, and the nightly scrape starts at 9 PM Central, which is
// already tomorrow in UTC.
export const SITE_TZ = 'America/Chicago';
/** YYYY-MM-DD of `d` (default now) in US Central time. */
export const dayOf = (d: Date = new Date()) => d.toLocaleDateString('en-CA', { timeZone: SITE_TZ });
