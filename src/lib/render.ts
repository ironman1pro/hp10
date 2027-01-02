// Page HTML + SEO data for every page type. Markup and copy follow homepros10-prototype/index.html.
import { POSTS, postHref } from '../data/posts';
import { BRAND, SITE_URL, SOCIAL_PROFILES, RULES, INDEX_PAGES, titleYear } from '../config';
import { SERVICES, SERVICE, HERO, type Service, oneOf } from '../data/services';
import { licenseFor, LOCAL_NOTE, FMCSA } from '../data/licenses';
import { fallbackPhoto, fallbackCount, small, type Photo } from '../data/fallbacks';
import { STATES, STATE, miles, type State, type City, type Hood } from './places';
import { tzAt } from '../data/states';
import {
  model, cityList, hoodList, liveCities, liveStates, liveServicesInCity, liveHoods, liveServicesInHood,
  liveCitiesForService, latest, otherTrades, h24List, rankChanges, liveSpecs, listChanged, rankScore, median, proChanged, servesArea, type Business, type List, type Market,
} from './model';
import { svg } from './icons';
import { ROSETTE } from './rosette';
import { esc, cap, fmt, andList, hash, monthYear, longDate, telHref } from './format';
import { hoursLines, hoursLD, is247, opensWeekend } from './hours';
import { gsize } from './photos';
import { readJson as photoPicks } from './photo-picks';
import { homePhotos, type HomePhoto } from './homepage-photos';
import { href, abs, sSegs, cSegs, hSegs, pSegs, tHome, tState, tCity, tHood, type Trail } from './urls';
import { cityDesc, cityTitle, hoodDesc, hoodTitle, listAnswer, listDesc, listTitle, proDesc, proTitle } from './seo';
import { areaOf, areaServedLD, serveLabel, servesPlace } from './service-area';

export interface Seo {
  segs: string[];
  title: string;
  desc: string;
  h1: string;
  index: boolean;
  ld: object[];
  lastmod?: string;
  image?: string;
  share?: string[]; // address segments whose share card to use (business pages: their main list)
  ctx: Ctx; // what the search popup starts with
}
export interface Page { html: string; seo: Seo }
export interface Ctx { cat: string | null; place: string | null; short?: string; k?: number }

/** Search-popup context for a place path like 'tx', 'tx/austin' or 'tx/austin/zilker'. */
function ctx(cat: string | null, segs: string[] | null): Ctx {
  if (!segs) return { cat, place: null };
  const st = STATES.find((x) => x.slug === segs[0])!;
  const c = segs[1] ? st.cityBy[segs[1]] : null, h = c && segs[2] ? c.hoodBy[segs[2]] : null;
  return { cat, place: segs.join('/'), short: h ? `${h.name}, ${c!.name}` : c ? c.name : st.name, k: h ? 1 : c ? 0 : 2 };
}

// ---------- shared bits ----------
const srcset = (p: string) =>
  p.endsWith('home-service-pro-greeting-homeowner.webp')
    ? `${p.replace('.webp', '-800w.webp')} 800w, ${p} 1600w`
    : `${p.replace('.webp', '-480w.webp')} 480w, ${p} 960w`;
export function slot(src: string, alt: string, v: number, opts: { eager?: boolean; sizes?: string } = {}) {
  const hero = src === HERO.photo;
  return `<span class="photo-slot v${v % 4}"><img src="${esc(src)}" srcset="${srcset(src)}" sizes="${opts.sizes || '(min-width:780px) 200px, 45vw'}" width="${hero ? 1600 : 960}" height="${hero ? 900 : 640}" alt="${esc(alt)}"${opts.eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}></span>`;
}
// ---------- real photos from the top pros (they fade one slot at a time: src/client/rotate.ts) ----------
type Pic = { b: string; n: string; p: string; k?: number; o?: string }; // stored photo base URL, business name, place, k: 1 = known sharp
/** Sharp enough for a photo card: card files are 800px wide, so the original must be at least that (scripts/photos.ts). */
const CARD_MIN = 800;
/** One photo per business: its first photo at least `min` wide when widths are recorded (k: 1), skipping businesses
 *  with none; without recorded widths, its first photo, checked by the page before it's shown (src/client/rotate.ts). */
function sharpPic(b: Business, place: string, min: number): Pic | null {
  if (!b.gphotos?.length) return null;
  // A hand-picked photo (data/photo-picks.json) comes first; 0 = none of this business's photos is good enough
  const pick = photoPicks()[b.id];
  if (pick === 0) return null;
  if (pick && b.gphotos[pick - 1]) {
    const w = b.gw?.[pick - 1];
    if (w === undefined) return { b: b.gphotos[pick - 1], n: b.name, p: place }; // page still checks its size
    if (w >= min) return { b: b.gphotos[pick - 1], n: b.name, p: place, k: 1 };
    return null; // the pick is too small for this slot (e.g. the hero)
  }
  if (!b.gw) return { b: b.gphotos[0], n: b.name, p: place };
  const i = b.gw.findIndex((w) => w >= min);
  return i < 0 ? null : { b: b.gphotos[i], n: b.name, p: place, k: 1 };
}
/** Photos of the top businesses on these lists: every list's #1 first, then the #2s, and so on down to #10 until the slot is full. Unchecked photos get
 *  a few spares, since the page drops any that turn out too small. */
function pickPics(lists: (List | null | undefined)[], max = 4, min = CARD_MIN): Pic[] {
  const ls = lists.filter((l): l is List => !!l), out: Pic[] = [], seen = new Set<string>();
  const full = () => out.filter((x) => x.k).length >= max || out.length >= max + 3;
  for (let r = 0; r < 10 && !full(); r++)
    for (const l of ls) {
      const b = l.items[r];
      if (!b || seen.has(b.id)) continue;
      const pic = sharpPic(b, l.hood ? l.hood.name : l.city.name, min);
      if (!pic) continue;
      seen.add(b.id); out.push(pic);
      if (full()) break;
    }
  // Known-sharp photos first
  return [...out.filter((x) => x.k), ...out.filter((x) => !x.k)].slice(0, Math.max(max, out.filter((x) => !x.k).length ? max + 3 : max));
}
/** A photo slot showing real photos (with a small credit), or the stock photo when there are none yet. */
function picSlot(pics: Pic[], src: string, alt: string, v: number, opts: { eager?: boolean; sizes?: string; big?: boolean } = {}) {
  if (!pics.length) return slot(src, alt, v, opts);
  const [w1, w2] = opts.big ? [800, 1200] : [320, 800], p = pics[0];
  const check = pics.length > 1 || !p.k; // rotates, or its photo still needs checking
  return `<span class="photo-slot real v${v % 4}"${check ? ` data-rot="${esc(JSON.stringify(pics))}" data-w="${w1},${w2}"` : ''}>` +
    `<img src="${esc(p.b)}-${w1}.webp" srcset="${esc(p.b)}-${w1}.webp ${w1}w, ${esc(p.b)}-${w2}.webp ${w2}w" sizes="${opts.sizes || '(min-width:780px) 300px, 50vw'}" alt="Photo from ${esc(p.n)}"${opts.eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>` +
    `<span class="pcap">${esc(p.n)} \u00b7 ${esc(p.p)}</span></span>`;
}
/** A hand-picked homepage photo, if that business is still on the site and still has that exact photo. */
function homePic(x: HomePhoto | undefined): Pic | null {
  const b = x && model().pros.find((p) => p.id === x.id);
  const url = b?.gphotos?.find((u) => u.endsWith(`/${x!.v}/${x!.n}`));
  return b && url ? { b: url, n: b.name, p: STATE[b.st].cityBy[b.city].name, k: 1, ...(x!.pos ? { o: x!.pos } : {}) } : null;
}
/** Homepage hero: real photos of the listed pros, one at a time (src/client/rotate.ts). Falls back to other sharp photos
 *  from the top pros, and to the stock picture only when there are no real photos at all. */
function heroSlot(lists: List[]) {
  const picked = homePhotos().hero.map(homePic).filter((x): x is Pic => !!x);
  const pics = picked.length ? picked : pickPics(lists, 5, 1200).filter((x) => x.k);
  if (!pics.length) return slot(HERO.photo, HERO.alt, 0, { eager: true, sizes: '(min-width:1040px) 1010px, 100vw' });
  const p = pics[0];
  return `<span class="photo-slot real v0" data-hero="${esc(JSON.stringify(pics))}">` +
    `<img src="${esc(p.b)}-1200.webp" srcset="${esc(p.b)}-800.webp 800w, ${esc(p.b)}-1200.webp 1200w" sizes="(min-width:1040px) 1010px, 100vw"${p.o ? ` style="object-position:${esc(p.o)}"` : ''} alt="Photo from ${esc(p.n)}" fetchpriority="high">` +
    `<span class="pcap">${esc(p.n)} \u00b7 ${esc(p.p)}</span></span>`;
}
/** Homepage service tile: a few real, hand-picked photos that fade from one to the next (src/client/rotate.ts);
 *  else the trade's top pros, else the stock picture. */
function tileSlot(s: Service, i: number) {
  const pics = (homePhotos().tiles[s.slug] || []).map(homePic).filter((x): x is Pic => !!x), p = pics[0];
  if (!p) return picSlot(pickPics(model().live.filter((l) => l.kind === 'city' && l.svc === s), 1), s.photo, '', i);
  return `<span class="photo-slot real v${i % 4}"${pics.length > 1 ? ` data-rot="${esc(JSON.stringify(pics))}" data-w="320,800"` : ''}>` +
    `<img src="${esc(p.b)}-800.webp" srcset="${esc(p.b)}-320.webp 320w, ${esc(p.b)}-800.webp 800w" sizes="(min-width:780px) 200px, 45vw"${p.o ? ` style="object-position:${esc(p.o)}"` : ''} alt="" loading="lazy" decoding="async">` +
    `<span class="pcap">${esc(p.n)} \u00b7 ${esc(p.p)}</span></span>`;
}
/** Every photo of each service tile, for the fading popup (src/pages/popup-photos.json.ts). Same order as popupPics, which holds the first one. */
export const popupAll = () => Object.fromEntries(SERVICES.map((s) => [s.slug, (homePhotos().tiles[s.slug] || []).map(homePic).filter((x): x is Pic => !!x)]));
/** The first photo of each, on every page so the popup opens at once (src/client/finder.ts): service -> [photo, business, place, position]. */
let popup: string | undefined;
export const popupPics = () => (popup ??= JSON.stringify(Object.fromEntries(SERVICES.flatMap((s) => {
  const p = (homePhotos().tiles[s.slug] || []).map(homePic).find((x) => !!x);
  return p ? [[s.slug, [p.b, p.n, p.p, p.o || '']]] : [];
}))));
const back = (segs: string[], label: string) => `<a class="back" href="${href(segs)}">${svg('back')}${esc(label)}</a>`;
export const crumbs = (trail: Trail) =>
  '<nav class="crumbs" aria-label="Breadcrumb">You are here: ' +
  trail.map((t, i) => (i < trail.length - 1 ? `<a href="${href(t[1])}">${esc(t[0])}</a>` : `<span aria-current="page">${esc(t[0])}</span>`)).join(' / ') +
  '</nav>';
const stars = (r: number) => `<span class="stars" role="img" aria-label="${r.toFixed(1)} out of 5 stars"><i style="width:${Math.round((r / 5) * 1000) / 10}%"></i></span>`;
const medal = (n: number) => `<span class="medal${n <= 3 ? ' m' + n : ''}" aria-hidden="true">${n}</span>`;
const chip = (segs: string[], label: string, icon?: string) => `<li><a class="chip" href="${href(segs)}">${icon ? svg(icon) : ''}${esc(label)}</a></li>`;
const placeLink = (segs: string[], title: string, sub: string, icon = 'city') =>
  `<a class="place-btn" href="${href(segs)}"><span class="ico">${svg(icon)}</span><span><b>${esc(title)}</b><small>${esc(sub)}</small></span></a>`;
const picTile = (s: Service, i: number, segs: string[], pics: Pic[] = []) =>
  `<a class="pic-tile" href="${href(segs)}"><span class="pic">${picSlot(pics, s.photo, s.alt, i)}</span><span class="txt"><b>${esc(s.btn)}</b><small>${esc(s.hint)}</small></span></a>`;
const blank = (kind: string, label: string) => `<button type="button" class="blank" data-sheet="${kind}">${esc(label)}${svg('chev')}</button>`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// ---------- JSON-LD ----------
const bcLD = (trail: Trail) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t[0], item: abs(t[1]) })) });
const collLD = (name: string, segs: string[], dateModified?: string) => ({
  '@context': 'https://schema.org', '@type': 'CollectionPage', name, url: abs(segs),
  isPartOf: { '@type': 'WebSite', name: BRAND, url: SITE_URL + '/' }, ...(dateModified ? { dateModified } : {}),
});
/** Public postal address: street and ZIP only when customers can visit. Service-area listings keep city and state. */
const postalLD = (b: Business) => {
  const city = STATE[b.st].cityBy[b.city], region = b.st.toUpperCase();
  return servesArea(b)
    ? { '@type': 'PostalAddress', addressLocality: city.name, addressRegion: region, addressCountry: 'US' }
    : { '@type': 'PostalAddress', streetAddress: b.street, addressLocality: city.name, postalCode: b.zip, addressRegion: region, addressCountry: 'US' };
};
const listLD = (name: string, items: Business[]) => ({
  '@context': 'https://schema.org', '@type': 'ItemList', name, numberOfItems: items.length,
  itemListElement: items.map((b, i) => ({ '@type': 'ListItem', position: i + 1,
    item: { '@type': SERVICE[b.service]?.schema || 'HomeAndConstructionBusiness', '@id': abs(pSegs(b)) + '#business', url: abs(pSegs(b)), name: b.name, telephone: b.phone,
      address: postalLD(b), ...(servesArea(b) ? { areaServed: areaServedLD(areaOf(b)) } : {}) } })),
});
const faqLD = (f: [string, string][]) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: f.map((q) => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: q[1] } })) });

// ---------- which pages search engines may index (INDEX_PAGES in src/config.ts) ----------
/** A 24-hour list that is mostly the city's own Top 10 again stays out of search. */
const ownH24 = (l: List) => {
  const main = new Set((cityList(l.state, l.city, l.svc)?.items || []).map((b) => b.id));
  return l.items.filter((b) => !main.has(b.id)).length >= RULES.h24Different;
};
export const listIndexed = (l: List) => l.kind === 'city' || (l.kind === 'hood' ? INDEX_PAGES.neighborhoods : l.kind === 'spec' ? INDEX_PAGES.specialties : INDEX_PAGES.h24 && ownH24(l));
/** A business page is worth indexing once it says something of its own: a description written in the admin. */
const proIndexed = (b: Business) => INDEX_PAGES.businesses || !!b.description;

// ---------- helpers ----------
const listSegs = (l: List) => (l.kind === 'spec' ? [...cSegs(l.city), l.svc.slug, l.spec!.slug] : l.kind === 'h24' ? [...cSegs(l.city), l.svc.slug, '24-hour'] : l.hood ? [...hSegs(l.hood), l.svc.slug] : [...cSegs(l.city), l.svc.slug]);
/** "drain cleaning services in Austin", "24-hour plumbers in Austin", "plumbers in Zilker", "plumbers in all of Austin" */
const rankPhrase = (l: List) =>
  l.kind === 'spec' ? `${l.spec!.low} in ${l.city.name}` : l.kind === 'h24' ? `24-hour ${l.svc.low} in ${l.city.name}` : l.hood ? `${l.svc.low} near ${l.hood.name}` : `${l.svc.low} in all of ${l.city.name}`;
// "Midtown Savannah, GA" rather than "Midtown Savannah, Savannah, GA" when the neighborhood already names the city
const listWhere = (l: List) => (l.hood ? l.hood.name + ', ' : '') + (l.hood && l.hood.name.toLowerCase().includes(l.city.name.toLowerCase()) ? '' : l.city.name + ', ') + l.state.abbr;
const hoodLive = (h: Hood) => liveServicesInHood(h).length > 0;
const placeKey = (segs: string[]) => segs.join('/');

// =============================================================== HOME
export function pHome(): Page {
  const tiles = SERVICES.map((s, i) =>
    `<button type="button" class="pic-tile" data-tile="${s.slug}" aria-pressed="false" aria-label="${esc(s.btn)}: ${esc(s.hint)}"><span class="pic">${tileSlot(s, i)}<span class="tick" aria-hidden="true">${svg('check')}</span></span><span class="txt"><b>${esc(s.btn)}</b><small>${esc(s.hint)}</small></span></button>`).join('');
  const sts = liveStates();
  const m = model();
  const checked = latest(m.live.map((l) => l.checked));
  // Popular lists: 12 different cities across the states, every service once before one repeats (biggest cities first, the most solid
  // list, i.e. the most businesses compared). Picks itself and updates as cities are added.
  const cityLists = m.live.filter((l) => l.kind === 'city');
  const cityWeight = new Map<City, number>();
  for (const l of cityLists) cityWeight.set(l.city, (cityWeight.get(l.city) || 0) + l.found);
  const usedSvc = new Set<string>(), popular: List[] = [];
  const byWeight = [...cityWeight.keys()].sort((a, b) => cityWeight.get(b)! - cityWeight.get(a)!);
  // First the biggest city of each state, then the next biggest cities
  const order = [...byWeight.filter((c, i) => byWeight.findIndex((x) => x.state === c.state) === i), ...byWeight];
  for (let round = 0; round < 2; round++, usedSvc.clear()) for (const c of order) {
    if (popular.length === 12 || popular.some((l) => l.city === c)) continue;
    const pick = cityLists.filter((l) => l.city === c && !usedSvc.has(l.svc.slug)).sort((a, b) => b.found - a.found)[0];
    if (pick) { popular.push(pick); usedSvc.add(pick.svc.slug); }
  }
  // Full rows only, with 2 and with 3 cards side by side: no card is ever alone on its row
  if (popular.length > 6) popular.length -= popular.length % 6;
  // Extra crawlable city+trade links from the home page, capped so the section stays short.
  const moreCityLists = cityLists.filter((l) => !popular.includes(l)).sort((a, b) => b.found - a.found).slice(0, 18);
  const html = '<div class="wrap home">' +
    '<section class="hero">' +
      `<div class="hero-img">${heroSlot(cityLists)}</div>` +
      '<div class="hero-in">' +
        // Trust badge: businesses we checked, rounded down to the thousand; shows at least 30,000 (Dustin's call, Dec 2026)
        `<p class="hero-badge">${svg('shield')}<span><b>${fmt(Math.max(30000, Math.floor(m.quality.checked / 1000) * 1000))}+</b> businesses checked</span></p>` +
        '<h1>Find the <span class="hl">top&nbsp;10 home&nbsp;pros</span> near&nbsp;you.</h1>' +
        '<p class="hero-sub">Plumbers, electricians, roofers and more, ranked by Google rating and review count. Checked every&nbsp;week.</p>' +
        '<form class="searchbar" id="hero-search" role="search" novalidate>' +
          '<div class="sb-field sb-svcwrap" id="sb-svc-field">' +
            `<button type="button" class="sb-trigger" id="sb-svc" data-find="cat" aria-haspopup="dialog"><span class="sb-ico" id="sb-svc-ico">${svg('search')}</span><span class="sb-txt"><small>What do you need?</small><b id="sb-svc-label" class="ph">Pick a service</b></span>${svg('chev', 'chev')}</button>` +
            `<button type="button" class="sb-x" id="sb-svc-x" aria-label="Clear service" hidden>${svg('x')}</button>` +
          '</div>' +
          '<div class="sb-field sb-svcwrap sb-div" id="sb-place-field">' +
            `<button type="button" class="sb-trigger" id="sb-place" data-find="place" aria-haspopup="dialog"><span class="sb-ico">${svg('pin')}</span><span class="sb-txt"><small>Where?</small><b id="sb-place-label" class="ph">City, neighborhood or ZIP</b></span></button>` +
            `<button type="button" class="sb-x" id="sb-place-x" aria-label="Clear area" hidden>${svg('x')}</button>` +
          '</div>' +
          `<button type="submit" class="sb-go">${svg('search')}<span>Search</span></button>` +
        '</form>' +
        '<p class="sb-msg" id="sb-msg" role="status" hidden></p>' +
        `<ul class="hero-trust"><li>${svg('shield')}Top-rated pros</li><li>${svg('refresh')}Updated weekly</li><li>${svg('smile')}Free, no sign-up</li></ul>` +
      '</div>' +
    '</section>' +
    `<section class="section home-sec"><div class="sec-head"><h2>What do you need help with?</h2><p class="hint">Tap a service to start your search.</p></div><div class="pics">${tiles}</div></section>` +
    (popular.length ? `<section class="section home-sec"><div class="sec-head"><h2>Popular lists</h2><p class="hint">The 10 best, checked and ranked.</p></div><ul class="plists">${popular.map((l) => {
      const top = l.items[0];
      return `<li><a class="plist" href="${href(listSegs(l))}"><span class="pl-img">${picSlot(pickPics([l], 1), l.svc.photo, l.svc.alt, 0, { sizes: '120px' })}</span>` +
        `<span class="pl-txt"><small>${esc(listWhere(l))}</small><b>10 Best ${esc(l.svc.title)}</b>` +
        `<span class="pl-top">${medal(1)}<span>${esc(top.name)}</span><span class="pl-rt">${svg('star')}${top.rating.toFixed(1)}</span></span></span></a></li>`;
    }).join('')}</ul>` +
    (moreCityLists.length ? `<ul class="chips top-lists">${moreCityLists.map((l) => chip(listSegs(l), `Best 10 ${l.svc.low} in ${l.city.name}`, l.svc.slug)).join('')}</ul>` : '') +
    '</section>' : '') +
    '<section class="section home-sec"><div class="sec-head"><h2>How it works</h2></div><ol class="steps">' +
      `<li><div class="s-top"><span class="s-ico">${svg('plumbers')}</span><span class="s-n" aria-hidden="true">1</span></div><b>Pick a service</b><span class="t">Plumber, roofer, cleaner and more.</span></li>` +
      `<li><div class="s-top"><span class="s-ico">${svg('pin')}</span><span class="s-n" aria-hidden="true">2</span></div><b>Pick your area</b><span class="t">Your city, neighborhood or ZIP code.</span></li>` +
      `<li><div class="s-top"><span class="s-ico">${svg('phone')}</span><span class="s-n" aria-hidden="true">3</span></div><b>Call one of the 10 best</b><span class="t">Ranked by Google stars and number of reviews.</span></li>` +
    '</ol></section>' +
    (sts.length ? '<section class="section home-sec"><div class="sec-head"><h2>Browse by city</h2></div>' + '<div class="state-grid">' + sts.map((st) => `<div class="state-card"><h3><a href="${href(sSegs(st))}">${esc(st.name)}</a></h3><ul>${liveCities(st).map((c) => `<li><a href="${href(cSegs(c))}">${esc(c.name)}${svg('next')}</a></li>`).join('')}</ul></div>`).join('') + '</div></section>' : '') +
    '<div class="dock" id="dock" role="region" aria-label="Your search" hidden></div>' +
  '</div>';
  return { html, seo: {
    segs: [], title: `${BRAND}: The 10 Best Home Service Pros Near You`,
    desc: 'Find the 10 best plumbers, electricians, roofers and more in your city or neighborhood. Compare ratings and reviews, then call.',
    h1: 'Find a great pro near you.', index: true, image: HERO.photo, ctx: ctx(null, null),
    ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: BRAND, url: SITE_URL + '/' },
      { '@context': 'https://schema.org', '@type': 'Organization', name: BRAND, url: SITE_URL + '/', logo: SITE_URL + '/logo.png',
        contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', url: SITE_URL + '/contact/' },
        ...(SOCIAL_PROFILES.length ? { sameAs: SOCIAL_PROFILES } : {}) }],
  } };
}

/** "Texas, Florida and Arizona": the states with live lists. */
export const liveStateNames = () => andList(liveStates().map((s) => s.name));

// =============================================================== PLACE ACCENTS
// Each state has its own color; each city a slightly shifted shade (stable per city). Dark enough for white text.
const STATE_HUE: Record<string, [number, number, number]> = { tx: [20, 78, 33], fl: [190, 80, 28], az: [12, 62, 36], nc: [222, 62, 32], ga: [335, 50, 33] };
function accent(st: State, city?: City) {
  const [h0, sat, l0] = STATE_HUE[st.slug] || [205, 40, 26];
  const shift = city ? (hash(city.slug) % 17) - 8 : 0;
  const h = (h0 + shift + 360) % 360;
  return `--c1:hsl(${h} ${sat}% ${l0}%);--c2:hsl(${(h + 18) % 360} ${Math.min(90, sat + 6)}% ${l0 + 9}%);--accent-city:hsl(${h} ${sat}% ${Math.max(28, l0)}%)`;
}
// A simple skyline silhouette for the hero background
const SKYLINE = '<svg class="ph-sky" viewBox="0 0 600 140" preserveAspectRatio="xMaxYMax meet" aria-hidden="true"><path fill="currentColor" d="M0 140V96h22V70h18v26h14V58h26v38h12V40h10V24h6v16h10v56h16V78h22v18h10V52h30v44h12V64h16v32h18V30h8V14h4v16h8v66h14V86h20V60h14V40h22v56h12V74h26v22h16V48h12V30h16v18h12v48h18V82h20v14h14V58h28v38h12V70h16v26h22V44h10V28h6v16h10v52h14V88h20v52z"/></svg>';
function placeHero(o: { style: string; eyebrow: string; h1: string; lead: string; stats: string[] }) {
  return `<header class="place-hero" style="${o.style}">` +
    '<div class="ph-dots" aria-hidden="true"></div>' + SKYLINE +
    `<p class="ph-eyebrow">${svg('pin')}${esc(o.eyebrow)}</p>` +
    `<h1 class="title">${esc(o.h1)}</h1>` +
    `<p class="ph-lead">${esc(o.lead)}</p>` +
    (o.stats.length ? `<ul class="ph-stats">${o.stats.map((x) => `<li>${x}</li>`).join('')}</ul>` : '') +
  '</header>';
}

// =============================================================== STATE HUB
export function pState(st: State): Page {
  const trail = tState(st), cities = liveCities(st);
  const svcs = SERVICES.filter((s) => liveCitiesForService(st, s).length);
  const html = `<div class="wrap city-page" style="${accent(st)}">` + back([], 'Home') +
    placeHero({ style: accent(st), eyebrow: 'Home services', h1: `Find a pro in ${st.name}`,
      lead: `The 10 best-rated home service pros in ${andList(cities.slice(0, 4).map((c) => c.name))}${cities.length > 4 ? ' and more' : ''}.`,
      stats: [`<b>${cities.length}</b> ${cities.length === 1 ? 'city' : 'cities'}`, `<b>${svcs.length}</b> services`, `${svg('refresh')}Updated weekly`] }) +
    `<section class="section" style="padding-top:6px"><h2>Pick your city</h2><div class="place-grid">${cities.map((c) => {
      const n = liveHoods(c).length;
      return placeLink(cSegs(c), c.name, n ? plural(n, 'neighborhood', 'neighborhoods') : plural(liveServicesInCity(c).length, 'service', 'services'), 'city');
    }).join('')}</div></section>` +
    `<section class="section"><h2>Or pick a service</h2><p class="hint">See the best in every ${esc(st.name)} city.</p><div class="pics">${svcs.map((s, i) => picTile(s, i, [st.slug, s.slug], pickPics(liveCities(st).map((c) => cityList(st, c, s))))).join('')}</div></section>` +
    `<section class="section"><h2>Top 10 lists by city</h2><p class="hint">Every live city and trade list in ${esc(st.name)}.</p>` +
    cities.map((c) => `<div class="smap-city"><h3><a href="${href(cSegs(c))}">${esc(c.name)}</a></h3><ul>` +
      liveServicesInCity(c).map((s) => `<li><a href="${href([...cSegs(c), s.slug])}">Best 10 ${esc(s.low)} in ${esc(c.name)}</a></li>`).join('') +
      liveSpecs(c).map((l) => `<li><a href="${href(listSegs(l))}">Best 10 ${esc(l.spec!.low)} in ${esc(c.name)}</a></li>`).join('') +
      '</ul></div>').join('') +
    '</section>' +
    crumbs(trail) + '</div>';
  return { html, seo: {
    segs: sSegs(st), title: `Home Service Pros in ${st.name} by City | ${BRAND}`,
    desc: `Find the 10 best home service businesses in ${andList(cities.map((c) => c.name))}${cities.some((c) => liveHoods(c).length) ? ' and their neighborhoods' : ''}.`,
    h1: `Find a pro in ${st.name}`, index: true, ctx: ctx(null, sSegs(st)),
    ld: [bcLD(trail), collLD(`Home Service Pros in ${st.name}`, sSegs(st))],
  } };
}

// =============================================================== CITY HUB
export function pCity(city: City): Page {
  const st = city.state, trail = tCity(city), where = city.name + ', ' + st.abbr;
  const svcs = liveServicesInCity(city), hoods = liveHoods(city), others = liveCities(st).filter((c) => c !== city);
  const specsAll = liveSpecs(city), h24s = svcs.map((x) => h24List(city, x)).filter((x): x is List => !!x);
  const nBiz = model().businesses.filter((b) => b.st === st.slug && b.city === city.slug).length;
  const checkedC = latest(svcs.map((x) => cityList(st, city, x)!.checked));
  const others2 = others.slice().sort((a, b) => (a.lat && city.lat ? miles([city.lat, city.lng], [a.lat, a.lng]) - miles([city.lat, city.lng], [b.lat, b.lng]) : 0)).slice(0, 10);
  // Service cards: photo, service, and the #1 pick (one quotable line per service), linking to the Top 10
  const cards = svcs.map((x, i) => {
    const l = cityList(st, city, x)!, t = l.items[0];
    return `<a class="svc-card" href="${href(listSegs(l))}"><span class="pic">${picSlot(pickPics([l]), x.photo, x.alt, i, { sizes: '(min-width:780px) 360px, 100vw' })}</span>` +
      `<span class="sc-body"><b class="sc-t">${esc(x.title)}</b><small>${esc(x.hint)}</small>` +
      `<span class="sc-top">${medal(1)}<span class="sc-name"><span class="sc-lab">Best ${esc(x.one)}<span class="sc-rt">${svg('star')}${t.rating.toFixed(1)} <small>(${fmt(t.reviews)})</small></span></span><span class="sc-biz">${esc(t.name)}</span></span></span>` +
      `<span class="sc-go">See the 10 best${svg('next')}</span></span></a>`;
  }).join('');
  const html = `<div class="wrap city-page" style="${accent(st, city)}">` + back(sSegs(st), st.name) +
    placeHero({ style: accent(st, city), eyebrow: `${st.name} \u00b7 Home services`, h1: `Find a pro in ${where}`,
      lead: `The 10 best-rated pros for every home service in ${city.name}, ranked by Google rating and number of reviews.`,
      stats: [`<b>${svcs.length}</b> services`, ...(hoods.length ? [`<b>${hoods.length}</b> neighborhoods`] : []), ...(checkedC ? [`${svg('refresh')}Updated weekly`] : [])] }) +
    `<section class="section home-sec ch-first"><div class="sec-head"><h2>What do you need help with?</h2><p class="hint">Tap a service to see the 10 best in ${esc(city.name)}.</p></div><div class="svc-cards">${cards}</div></section>` +
    (specsAll.length || h24s.length ? `<section class="section home-sec"><div class="sec-head"><h2>Find a specialist</h2><p class="hint">Narrower lists for specific jobs.</p></div><ul class="chips">${h24s.map((x) => chip(listSegs(x), '24-hour ' + x.svc.low, 'clock')).join('')}${specsAll.map((x) => chip(listSegs(x), x.spec!.title, x.svc.slug)).join('')}</ul></section>` : '') +
    (hoods.length ? `<section class="section home-sec"><div class="sec-head"><h2>Want someone closer to home?</h2><p class="hint">Pick your neighborhood.</p></div><ul class="chips">${hoods.map((h) => chip(hSegs(h), h.name, 'pin')).join('')}</ul></section>` : '') +
    (others2.length ? `<section class="section home-sec"><div class="sec-head"><h2>Nearby cities</h2></div><ul class="chips">${others2.map((c) => chip(cSegs(c), c.name, 'city')).join('')}</ul></section>` : '') +
    crumbs(trail) + '</div>';
  const top = svcs.slice(0, 3).map((s) => s.low);
  return { html, seo: {
    segs: cSegs(city), title: cityTitle(where),
    desc: cityDesc({ where, trades: top, hoods: hoods.map((h) => h.name) }),
    h1: `Find a pro in ${where}`, index: true, ctx: ctx(null, cSegs(city)),
    ld: [bcLD(trail), collLD(`Home Service Pros in ${where}`, cSegs(city))],
  } };
}

// =============================================================== NEIGHBORHOOD HUB
export function pHood(h: Hood): Page {
  const city = h.city, st = city.state, trail = tHood(h), where = h.name + ', ' + city.name;
  const svcs = liveServicesInHood(h), near = liveHoods(city).filter((x) => x !== h);
  const html = `<div class="wrap city-page" style="${accent(st, city)}">` + back(cSegs(city), 'All of ' + city.name) +
    placeHero({ style: accent(st, city), eyebrow: `${city.name}, ${st.abbr} \u00b7 Neighborhood`, h1: `Find a pro in ${where}`,
      lead: `The 10 best-rated pros near ${h.name}, for every service with enough businesses nearby.`,
      stats: [`<b>${svcs.length}</b> ${svcs.length === 1 ? 'service' : 'services'}`, `ZIP ${esc(h.zips.join(', '))}`, `${svg('refresh')}Updated weekly`] }) +
    `<section class="section" style="padding-top:6px"><h2>What do you need help with?</h2><div class="pics">${svcs.map((s, i) => picTile(s, i, [...hSegs(h), s.slug], pickPics([hoodList(h.city.state, h.city, h, s)]))).join('')}</div></section>` +
    `<section class="section"><h2>Nearby neighborhoods</h2><ul class="chips">${near.map((x) => chip(hSegs(x), x.name, 'pin')).join('')}${chip(cSegs(city), 'All of ' + city.name, 'city')}</ul></section>` +
    crumbs(trail) + '</div>';
  return { html, seo: {
    segs: hSegs(h), title: hoodTitle(h.name, city.name, st.abbr),
    desc: hoodDesc({ hood: h.name, city: city.name, zips: h.zips }),
    h1: `Find a pro in ${where}`, index: INDEX_PAGES.neighborhoods, ctx: ctx(null, hSegs(h)),
    ld: [bcLD(trail), collLD(`Home Service Pros in ${where}`, hSegs(h))],
  } };
}

// =============================================================== SERVICE HUB
/** Links to this trade's blog posts, if it has any. */
const guides = (s: Service) => { const g = POSTS.filter((p) => p.svc === s.slug); return g.length ? `<section class="section"><h2>Guides</h2><ul class="post-more">${g.map((p) => `<li><a href="${postHref(p)}"><small>${p.who === 'biz' ? 'For business owners' : 'For homeowners'}</small>${esc(p.h1)}</a></li>`).join('')}</ul></section>` : ''; };
export function pService(s: Service): Page {
  const trail: Trail = [...tHome(), [s.title, [s.slug]]];
  const sts = STATES.filter((st) => liveCitiesForService(st, s).length);
  const html = '<div class="wrap">' + back([], 'Home') +
    `<header class="page-head"><h1 class="title">Find ${esc(s.ask)} near you</h1></header>` +
    `<button type="button" class="go" data-sheet="place">${svg('pin')}Pick your area</button>` +
    sts.map((st) => `<section class="section"><h2><a href="${href([st.slug, s.slug])}">${esc(st.name)}</a></h2><ul class="chips">${liveCitiesForService(st, s).map((c) => chip([...cSegs(c), s.slug], c.name, 'city')).join('')}</ul></section>`).join('') +
    guides(s) +
    crumbs(trail) + '</div>';
  return { html, seo: {
    segs: [s.slug], title: `Best ${s.title} by State and City | ${BRAND}`,
    desc: `Find the 10 best ${s.low} in your state, city or neighborhood. Ranked by Google rating and review count.`,
    h1: `Find ${s.ask} near you`, index: true, image: s.photo, ctx: ctx(s.slug, null),
    ld: [bcLD(trail), collLD(`Best ${s.title} by State`, [s.slug])],
  } };
}

// =============================================================== STATE + SERVICE
export function pStateService(st: State, s: Service): Page {
  const segs = [st.slug, s.slug], trail: Trail = [...tState(st), [s.title, segs]];
  const lists = liveCitiesForService(st, s).map((c) => cityList(st, c, s)!);
  const checked = latest(lists.map((l) => l.checked)), changed = latest(lists.map(listChanged));
  const cards = lists.map((l) =>
    `<div class="citycard"><h3>${esc(l.city.name)}</h3>` +
    l.items.slice(0, 3).map((b, i) => `<a class="mini" href="${href(pSegs(b))}">${medal(i + 1)}<b>${esc(b.name)}</b>${stars(b.rating)}</a>`).join('') +
    `<a class="btn" href="${href(listSegs(l))}">See all 10 in ${esc(l.city.name)}</a></div>`).join('');
  const html = '<div class="wrap">' + back(sSegs(st), st.name) +
    `<header class="page-head"><h1 class="title">Best ${esc(s.title)} in ${esc(st.name)}</h1><p class="lead">The top 3 in each city. Tap a city to see all 10.</p></header>` +
    `<div class="citycards">${cards}</div>` + crumbs(trail) + '</div>';
  return { html, seo: {
    segs, title: `Best ${s.title} in ${st.name} by City (${titleYear()}) | ${BRAND}`,
    desc: `Top-rated ${s.low} in ${andList(lists.map((l) => l.city.name))}, ${st.name}: the 10 best in each city, ranked by Google rating and reviews, with phone numbers and hours.`,
    h1: `Best ${s.title} in ${st.name}`, index: true, lastmod: changed, image: s.photo, ctx: ctx(s.slug, sSegs(st)),
    ld: [bcLD(trail), collLD(`Best ${s.title} in ${st.name}`, segs, changed)],
  } };
}

// =============================================================== TOP 10 LIST
function listStats(items: Business[]) {
  const n = items.length;
  const avg = (items.reduce((a, b) => a + b.rating, 0) / n).toFixed(1);
  const total = items.reduce((a, b) => a + b.reviews, 0);
  const n24 = items.filter((b) => is247(b.hours));
  const weekend = items.filter((b) => opensWeekend(b.hours));
  const most = items.slice().sort((a, b) => b.reviews - a.reviews)[0];
  return { avg, total, n24, weekend, most };
}

/** "Plumbing specialist", or "Also does: HVAC, Electrical" for multi-trade businesses. */
function tradeTag(b: Business, svc: Service) {
  const other = otherTrades(b).map((s) => SERVICE[s].trade);
  return other.length
    ? `<span class="tag" title="Lists other trades on Google, so it ranks a little lower than a specialist with the same reviews">Also does: ${esc(andList(other))}</span>`
    : `<span class="tag tag-spec">${svg('check')}${esc(svc.trade)} specialist</span>`;
}

/**
 * One fallback photo per business, used on every list and on its own page.
 * Assigned list by list (city lists first): a business keeps its ID-based photo unless another
 * business on the same list already has it, then it moves to the next free one.
 */
let FB: Map<string, number> | null = null;
function fbIndex(b: Business, svc: Service): number {
  if (!FB) {
    // Graph coloring: businesses that share a live list should get different photos.
    // A clash on a city list costs far more than one on a neighborhood list, so city lists never repeat.
    // Each business prefers its own ID-based photo; a few passes then remove clashes where possible.
    FB = new Map();
    const m = model(), nb = new Map<string, Map<string, number>>(), trade = new Map<string, Service>();
    for (const l of [...m.live, ...m.h24]) {
      const w = l.kind === 'city' ? 1000 : l.kind === 'hood' ? 1 : 10; // city lists must never repeat
      for (const x of l.items) {
        trade.set(x.id, l.svc);
        let s = nb.get(x.id); if (!s) nb.set(x.id, (s = new Map()));
        for (const y of l.items) if (y.id !== x.id) s.set(y.id, Math.max(s.get(y.id) || 0, w));
      }
    }
    const ids = [...nb.keys()].sort((p, q) => nb.get(q)!.size - nb.get(p)!.size || p.localeCompare(q));
    const pick = (id: string) => {
      const n = fallbackCount(trade.get(id)!), cost = new Array(n).fill(0);
      for (const [o, w] of nb.get(id)!) { const k = FB!.get(o); if (k !== undefined) cost[k] += w; }
      const pref = hash(id) % n;
      let best = pref;
      for (let j = 1; j < n; j++) { const k = (pref + j) % n; if (cost[k] < cost[best]) best = k; }
      FB!.set(id, best);
    };
    for (let pass = 0; pass < 8; pass++) for (const id of ids) pick(id);
  }
  return FB.get(b.id) ?? hash(b.id) % fallbackCount(svc);
}
const fbOf = (b: Business, svc: Service) => fallbackPhoto(svc, fbIndex(b, svc));

/** ♡ Save button: the visitor's shortlist lives in their browser (localStorage), so the button carries what the Saved page shows. */
/** The last word and an icon kept together, so a wrapped line never leaves the arrow alone. */
const nwLast = (text: string, icon: string) => { const i = text.lastIndexOf(' '); return `${esc(text.slice(0, i + 1))}<span class="nw">${esc(text.slice(i + 1))}${icon}</span>`; };

/** Share button: the phone's own share sheet, or a small menu (copy link, WhatsApp, Facebook, X, email) on computers. */
const shareBtn = (text: string, label: string, cls = '') =>
  `<button type="button" class="share-btn${cls ? ' ' + cls : ''}" data-share="${esc(text)}" aria-haspopup="menu">${svg('share')}<span>${label}</span></button>`;

function saveBtn(b: Business, svc: Service, cls: string, label = '') {
  const st = STATES.find((x) => x.slug === b.st)!, city = st.cityBy[b.city];
  // Where it ranks (best spot on a live list) and what the row shows, so the Saved page can draw the same row.
  const top = (model().ranksBy.get(b.id) || []).slice().sort((x, y) => x.rank - y.rank)[0];
  const other = otherTrades(b).map((x) => SERVICE[x].trade);
  const data = { id: b.id, n: b.name, u: href(pSegs(b)), r: b.rating, v: b.reviews, p: b.phone, w: b.website, s: svc.title, c: `${city.name}, ${st.abbr}`,
    k: top?.rank || 0, l: top ? cap(rankPhrase(top.list).replace(' in all of ', ' in ')) : '', z: servesArea(b) ? '' : b.zip, tz: tzAt(st, b.lat, b.lng), h: b.hours,
    t: other.length ? 'Also does: ' + andList(other) : svc.trade + ' specialist',
    i: b.gphotos?.length && !b.photo ? gsize(b.gphotos[0], 320, 240) : b.photo || small(fbOf(b, svc).src),
    f: small(fbOf(b, svc).src) };
  return `<button type="button" class="${cls}" data-save="${esc(JSON.stringify(data))}" aria-pressed="false" aria-label="Save ${esc(b.name)}">${svg('heart')}${label ? `<span>${label}</span>` : ''}</button>`;
}

function row(b: Business, rank: number, showHood: boolean, tz: string, svc: Service, mostReviewed: boolean, chg?: { label: string; cls: string }, fb: Photo = fbOf(b, svc)) {
  const hood = b.hood ? STATES.find((x) => x.slug === b.st)!.cityBy[b.city].hoodBy[b.hood] : null;
  const url = href(pSegs(b));
  const eager = rank <= 2;
  const photo = b.gphotos?.length && !b.photo
    ? `<img src="${esc(gsize(b.gphotos[0], 320, 240))}" data-fallback="${esc(small(fb.src))}" width="320" height="240" alt="${esc(b.name)}" referrerpolicy="no-referrer"${eager ? '' : ' loading="lazy" decoding="async"'}>`
    : `<img src="${esc(b.photo || small(fb.src))}" width="320" height="240" alt="${esc(b.photo ? b.name : fb.alt)}"${eager ? '' : ' loading="lazy" decoding="async"'}>`;
  const city = STATES.find((x) => x.slug === b.st)!.cityBy[b.city];
  const where = servesArea(b) ? (b.servesText || serveLabel(areaOf(b))) : [showHood && hood ? hood.name : '', b.zip].filter(Boolean).join(' \u00b7 ');
  return `<li class="r${rank === 1 ? ' r1' : ''}" data-open="0" data-247="${is247(b.hours) ? 1 : 0}">` +
    `<div class="r-ph"><a class="r-photo" href="${url}" tabindex="-1" aria-hidden="true">${photo}${medal(rank)}</a>${saveBtn(b, svc, 'save')}</div>` +
    '<div class="r-body">' +
      `<h2><a href="${url}">${esc(b.name)}</a></h2>` +
      `<div class="meta">${stars(b.rating)}<b>${b.rating.toFixed(1)}</b><span>${fmt(b.reviews)} reviews</span></div>` +
      '<div class="r-tags">' +
        `<span class="status" data-hours='${esc(JSON.stringify(b.hours))}' data-tz="${tz}">${esc(hoursLines(b.hours)[0])}</span>` +
        (chg ? `<span class="tag ${chg.cls}">${esc(chg.label)}</span>` : '') +
        (mostReviewed ? '<span class="tag tag-hot">Most reviewed</span>' : '') +
        tradeTag(b, svc) +
        (where ? `<span class="tag">${svg('pin')}${esc(where)}</span>` : '') +
      '</div>' +
    '</div>' +
    '<div class="r-actions">' +
      `<a class="call" href="${telHref(b.phone)}" aria-label="Call ${esc(b.name)}, ${esc(b.phone)}">${svg('phone')}<span>Call</span><small>${esc(b.phone)}</small></a>` +
      `<a class="btn r-more" href="${url}">View details${svg('next')}</a>` +
    '</div></li>';
}

export function pList(l: List): Page {
  const s = l.svc, city = l.city, st = l.state, h = l.hood, isH = l.kind === 'h24', sp = l.kind === 'spec' ? l.spec! : null;
  const where = listWhere(l), short = h ? h.name : city.name;
  const label = sp ? sp.title : isH ? '24-Hour ' + s.title : s.title, lowL = sp ? sp.low : isH ? '24-hour ' + s.low : s.low;
  const segs = listSegs(l);
  const trail: Trail = sp ? [...tCity(city), [s.title, [...cSegs(city), s.slug]], [sp.title, segs]] : isH ? [...tCity(city), [s.title, [...cSegs(city), s.slug]], ['Open 24 hours', segs]] : [...(h ? tHood(h) : tCity(city)), [s.title, segs]];
  const changes = rankChanges(l);
  const h24 = !isH && !sp && !h ? h24List(city, s) : null;
  const specs = !isH && !sp ? liveSpecs(city, s) : [];
  const items = l.items, S = listStats(items), lead = items[0], n24 = S.n24.length, nw = S.weekend.length;
  const checked = l.checked, month = monthYear(checked);
  const prep = h ? 'near' : 'in'; // neighborhood lists cover pros within a few miles
  const h1Text = `10 Best ${label} ${prep} ${where}`;
  const intro = sp
    ? `These are the 10 best-rated ${sp.low} in ${city.name}. We found ${l.found} ${s.low} in ${city.name} that list this specialty on Google, and ranked them by star rating and number of reviews. Together these 10 have ${fmt(S.total)} reviews and average ${S.avg} stars; ${lead.name} ranks first with ${lead.rating.toFixed(1)} stars from ${fmt(lead.reviews)} reviews.`
    : isH
    ? `Need an emergency ${s.one}? These are the 10 highest-rated ${s.low} in ${city.name} that list 24-hour, 7-day opening on Google. Out of ${l.found} ${s.low} in ${city.name} with round-the-clock hours, these average ${S.avg} stars across ${fmt(S.total)} Google reviews. ${lead.name} ranks first with ${lead.rating.toFixed(1)} stars from ${fmt(lead.reviews)} reviews.`
    : [
    `We compared ${s.low} ${h ? 'within ' + RULES.hoodMiles + ' miles of ' + h.name : 'across ' + city.name} by star rating and review volume${h ? ', with a small edge for the ones closest to ' + h.name : ''}. These 10 average ${S.avg} stars across ${fmt(S.total)} Google reviews${s.emerg && n24 ? `, and ${n24} of them ${n24 === 1 ? 'is' : 'are'} open 24 hours` : ''}. ${nw === 10 ? 'All 10' : nw} of them are open on weekends.`,
    `These are the 10 highest-rated ${s.low} ${h ? 'near ' + h.name + ', ' + city.name : 'in ' + city.name}. Together they have ${fmt(S.total)} reviews and an average rating of ${S.avg}. ${lead.name} ranks first with ${lead.rating.toFixed(1)} stars from ${fmt(lead.reviews)} reviews.`,
    `Looking for ${(/^(a|e|i|o|u|hvac)/i.test(s.one) ? 'an ' : 'a ') + s.one} ${prep} ${short}? Start with these 10. Ratings average ${S.avg} stars over ${fmt(S.total)} reviews, and the most-reviewed, ${S.most.name}, has ${fmt(S.most.reviews)} reviews.`,
  ][hash(where + s.slug) % 3];
  // Direct answer at the top of the list: same #1, rating and review count as the FAQ and ItemList.
  const oneL = sp ? sp.one : (isH ? '24-hour ' : '') + s.one;
  const answer = listAnswer({ one: oneL, prep, where, items, checked });
  const nSpec = items.filter((b) => !otherTrades(b).length).length;
  const quick = '<section class="qa" aria-labelledby="qa-h">' +
    '<h2 class="qa-h" id="qa-h">Quick answer</h2>' +
    `<p class="qa-a">${esc(answer)}</p>` +
    '<ul class="qa-stats">' +
      `<li><b>${S.avg}\u2605</b><span>average rating</span></li>` +
      `<li><b>${fmt(S.total)}</b><span>Google reviews</span></li>` +
      (s.emerg ? `<li><b>${n24}</b><span>open 24/7</span></li>` : `<li><b>${nw}</b><span>open weekends</span></li>`) +
      `<li><b>${nSpec}</b><span>${esc(s.trade.toLowerCase())} specialists</span></li>` +
    '</ul>' +
    `<p class="qa-fine">Checked <time datetime="${checked}">${longDate(checked)}</time> \u00b7 <a href="/how-we-rank/">How we rank</a></p></section>`;
  const faq: [string, string][] = [
    [`Who is the best-rated ${oneL} ${prep} ${short}?`, `${lead.name} is the top-rated ${oneL} ${prep} ${short}, with ${lead.rating.toFixed(1)} stars from ${fmt(lead.reviews)} Google reviews. Rankings checked weekly. Last checked ${longDate(checked)}.`],
    sp ? [`How many ${s.low} in ${short} offer this?`, `We found ${l.found} ${s.low} in ${city.name} that list ${sp.low.replace(/ (services|companies|plumbers|electricians|installers|contractors|cleaners)$/, '')} on Google. These are the 10 with the best ratings.`]
    : isH ? [`How many ${s.low} in ${short} are open 24 hours?`, `We found ${l.found} ${s.low} in ${city.name} open 24 hours, 7 days a week. These are the 10 with the best ratings.`]
    : s.emerg
      ? [`Which ${s.low} ${prep} ${short} are open 24 hours?`, n24 ? `${andList(S.n24.map((b) => b.name))} ${n24 === 1 ? 'is' : 'are'} open 24 hours, 7 days a week.` : 'None of these 10 are open 24 hours. Check each listing for its hours.']
      : [`Which ${s.low} ${prep} ${short} are open on weekends?`, nw === 10 ? 'All 10 are open on Saturday or Sunday.' : nw ? `${andList(S.weekend.map((b) => b.name))} ${nw === 1 ? 'is' : 'are'} open on Saturday or Sunday.` : 'None of these 10 list weekend hours. Call to ask.'],
    [`Which ${s.one} ${prep} ${short} has the most reviews?`, `${S.most.name} has the most, with ${fmt(S.most.reviews)} Google reviews and a ${S.most.rating.toFixed(1)} rating.`],
    ['How is this list ranked?', `We rank by Google star rating weighted by review count, so a 4.9 with 400 reviews beats a 5.0 with 8. ${s.trade} specialists get a small edge over companies that also list other trades. Details were last checked ${longDate(checked)}.`],
  ];
  // Before you hire: official license lookup for this trade and state, plus plain advice.
  const lic = licenseFor(st.slug, s.slug);
  const ext = (a: { name: string; url: string }) => `<a href="${a.url}" target="_blank" rel="noopener">${esc(a.name)}${svg('ext', 'ext')}</a>`;
  const tip = (icon: string, title: string, text: string, cls = '') => `<li class="tip${cls}"><span class="tip-ic">${svg(icon)}</span><div><b>${title}</b><p>${text}</p></div></li>`;
  const tips = [
    tip('shield', 'Check the license.', lic ? `In ${esc(st.name)}, look them up with the ${ext(lic)}.` : LOCAL_NOTE[st.slug] ? esc(LOCAL_NOTE[st.slug]) : `Ask which licenses and permits they hold for work in ${esc(city.name)}, and check with the city if the job needs a permit.`, ' tip-key'),
    s.slug === 'movers' ? tip('movers', 'Moving to another state?', `The mover needs a USDOT number. Check it at ${ext(FMCSA)}.`, ' tip-wide') : '',
    tip('umbrella', 'Ask for proof of insurance.', 'Liability insurance covers damage to your home if something goes wrong.'),
    tip('doc', 'Get 2 or 3 written quotes.', 'Compare what each one includes, not just the price.'),
    tip('cash', "Don't pay everything upfront.", 'A deposit is normal. Pay the rest when the work is done.'),
    tip('chat', 'Read the newest reviews.', 'Recent reviews say more about the business today than old ones.'),
  ].filter(Boolean);
  const hire = `<section class="hire-box" aria-labelledby="hire-h"><div class="box-head"><span class="box-badge">${svg('check')}</span><div>` +
    `<h2 id="hire-h">Before you hire ${(/^(a|e|i|o|u|hvac)/i.test(s.one) ? 'an ' : 'a ') + esc(s.one)}</h2><p>${tips.length} quick checks before you call.</p></div></div>` +
    `<ol class="tips">${tips.join('')}</ol></section>`;
  if (lic) faq.splice(3, 0, [`How do I check if ${(/^(a|e|i|o|u|hvac)/i.test(s.one) ? 'an ' : 'a ') + s.one} in ${short} is licensed?`, `Look them up with the ${lic.name} at ${lic.url}. Also ask for proof of insurance before work starts.`]);
  const market = marketBox(l);
  if (market.faq) faq.push(market.faq);
  const table = '<details class="fold"><summary>Compare all 10 side by side</summary><div class="tbl-wrap"><table><thead><tr><th>#</th><th>Business</th><th>Rating</th><th>Reviews</th>' + (s.emerg ? '<th>24/7</th>' : '<th>Weekends</th>') + (h ? '' : '<th>Score</th>') + '</tr></thead><tbody>' +
    items.map((b, i) => `<tr><td class="num">${i + 1}</td><td><a href="${href(pSegs(b))}">${esc(b.name)}</a></td><td class="num">${b.rating.toFixed(1)}</td><td class="num">${fmt(b.reviews)}</td><td>${(s.emerg ? is247(b.hours) : opensWeekend(b.hours)) ? 'Yes' : 'No'}</td>${h ? '' : `<td class="num">${rankScore(b).toFixed(2)}</td>`}</tr>`).join('') +
    '</tbody></table></div>' + (h ? '' : `<p class="market-fine">Score = (rating × reviews + 4.3 × 60) ÷ (reviews + 60), less a little for each extra trade. <a href="/how-we-rank/">How we rank</a></p>`) + '</details>';

  const hoods = liveHoods(city, s);
  // One compact "Near: <area>" button opens the neighborhood picker; the full links sit lower on the page for search engines
  const narrow = hoods.length && !isH && !sp
    ? `<div class="near-row"><button type="button" class="near-btn" data-near="${cSegs(city).join('/')}" aria-haspopup="dialog">${svg('pin')}<span class="near-lbl">Near:</span><b>${esc(h ? h.name : 'All of ' + city.name)}</b>${svg('chev')}</button>` +
      `<span class="near-count">${hoods.length} neighborhood${hoods.length === 1 ? '' : 's'}</span></div>`
    : '';
  const hoodLinks = hoods.length && !isH && !sp
    ? `<h2>${esc(s.title)} by neighborhood in ${esc(city.name)}</h2><ul class="chips">` +
      (h && cityList(st, city, s) ? chip([...cSegs(city), s.slug], 'All of ' + city.name, 'city') : '') +
      hoods.filter((x) => x !== h).map((x) => chip([...hSegs(x), s.slug], x.name, 'pin')).join('') + '</ul>'
    : '';
  const dist = (c: City) => (c.lat && city.lat ? miles([city.lat, city.lng], [c.lat, c.lng]) : 9999);
  const otherCities = liveCitiesForService(st, s).filter((c) => c !== city).sort((a, b) => dist(a) - dist(b)).slice(0, 8)
    .map((c) => chip([...cSegs(c), s.slug], c.name + ', ' + st.abbr, 'city')).join('') + chip([st.slug, s.slug], 'All of ' + st.name, 'flag');
  const otherSvcs = (h ? liveServicesInHood(h) : liveServicesInCity(city)).filter((x) => x !== s)
    .map((x) => chip([...(h ? hSegs(h) : cSegs(city)), x.slug], x.title, x.slug)).join('');
  const backLink = isH || sp ? back([...cSegs(city), s.slug], `All ${s.low} in ${city.name}`) : h && hoodLive(h) ? back(hSegs(h), 'Other services in ' + h.name) : back(cSegs(city), 'Other services in ' + city.name);

  const html = '<div class="wrap narrow">' + `<div class="top-row">${backLink}${shareBtn(h1Text, 'Share')}</div>` +
    `<header class="page-head"><h1 class="title">10 Best ${sp ? esc(sp.title) : (isH ? '24-Hour ' : '') + blank('cat', s.title)} ${prep} ${blank('place', where)}</h1>` +
      `<p class="tiphint">Tap a yellow word to change it. Tap <b>Call</b> to talk to a pro.</p></header>` +
    quick +
    narrow +
    '<div class="toolbar" role="group" aria-label="Filter the list">' +
      `<button type="button" class="fchip" id="open-only" aria-pressed="false">${svg('clock')}Open now</button>` +
      (s.emerg && n24 && !isH ? `<button type="button" class="fchip" id="only-247" aria-pressed="false">${svg('star')}Open 24/7</button>` : '') +
      (h24 ? `<a class="fchip" href="${href(listSegs(h24))}">${svg('clock')}10 best open 24 hours${svg('next')}</a>` : '') +
      (isH || sp ? `<a class="fchip" href="${href([...cSegs(city), s.slug])}">${svg('back')}All ${esc(s.low)} in ${esc(city.name)}</a>` : '') +
      '<span class="count" id="open-count" aria-live="polite"></span></div>' +
    `<ol class="rows" id="rows" aria-label="Top 10 ${esc(lowL)}">${items.map((b, i) => row(b, i + 1, !h, tzAt(st, b.lat, b.lng), s, b === S.most && i > 0, changes.get(b.id))).join('')}</ol>` +
    '<div class="no-open" id="rows-empty" hidden><b>No one matches right now.</b><p>You can still call and leave a message.</p><button type="button" class="btn" data-showall>Show all 10</button></div>' +
    (() => {
      // Service-area businesses that travel here stay off the ranked Top 10, and show in their own list.
      if (l.kind !== 'city') return '';
      const onList = new Set(items.map((b) => b.id));
      const extra = model().pros.filter((b) => b.service === s.slug && servesPlace(b, st.slug, city.slug) && !onList.has(b.id)).sort((a, b) => rankScore(b) - rankScore(a) || b.reviews - a.reviews).slice(0, 10);
      return extra.length ? `<section class="section"><h2>Also serving ${esc(city.name)}</h2><p class="hint">These ${esc(s.low)} go to customers in ${esc(city.name)}. They are not ranked on this Top 10.</p><ul class="mini-list">${extra.map((b) => `<li><a href="${href(pSegs(b))}"><span><b>${esc(b.name)}</b><small>${b.rating.toFixed(1)} ★ · ${fmt(b.reviews)} reviews · ${esc((b.servesText || serveLabel(areaOf(b))))}</small></span></a></li>`).join('')}</ul></section>` : '';
    })() +
    `<div class="share-cta"><p><b>Know someone who needs ${(/^(a|e|i|o|u|hvac)/i.test(s.one) ? 'an ' : 'a ') + esc(s.one)}?</b> Send them this list.</p>${shareBtn(h1Text, 'Share this list', 'share-big')}</div>` +
    '<div class="more">' +
      `<section class="about-box" aria-labelledby="about-h"><h2 id="about-h">About this list</h2><p>${esc(intro)}</p>` +
        `<div class="about-meta"><span class="meta-pill">${svg('refresh')}Updated weekly</span><span class="meta-pill">${svg('check')}Last checked <time datetime="${checked}">${longDate(checked)}</time></span>` +
        `<a class="meta-pill" href="/how-we-rank/">How we rank${svg('arrow')}</a></div>${table}</section>` + market.html + hire +
      `<h2>Questions people ask</h2><div class="faq">${faq.map((q) => `<details><summary>${esc(q[0])}</summary><p>${esc(q[1])}</p></details>`).join('')}</div>` +
      hoodLinks +
      (specs.length ? `<h2>${esc(s.title)} by specialty in ${esc(city.name)}</h2><ul class="chips">${specs.map((x) => chip(listSegs(x), x.spec!.title, 'check')).join('')}</ul>` : '') +
      (otherSvcs ? `<h2>Other services in ${esc(short)}</h2><ul class="chips">${otherSvcs}</ul>` : '') +
      `<h2>${esc(s.title)} in nearby cities</h2><ul class="chips">${otherCities}</ul>` +
    '</div>' + crumbs(trail) + '</div>';
  return { html, seo: {
    segs, title: listTitle(isH ? '24-Hour ' + s.title : label, where, short),
    desc: listDesc({ n: 10, low: lowL, where, lead: lead.name, rating: lead.rating, reviews: lead.reviews, avg: S.avg }),
    h1: h1Text, index: listIndexed(l), lastmod: listChanged(l), image: s.photo, ctx: ctx(s.slug, h ? hSegs(h) : cSegs(city)),
    ld: [bcLD(trail), collLD(h1Text, segs, listChanged(l)), listLD(h1Text, items), faqLD(faq)],
  } };
}

/** "How Austin compares": our own numbers for this city's whole market, next to the same trade in every other live city. */
function marketBox(l: List): { html: string; faq: [string, string] | null } {
  const mk = l.market, s = l.svc;
  if (l.kind !== 'city' || !mk) return { html: '', faq: null };
  const others = model().live.filter((x) => x.kind === 'city' && x.svc === s && x !== l && x.market).map((x) => x.market!);
  if (others.length < 3) return { html: '', faq: null };
  const avg = (f: (m: Market) => number) => others.reduce((n, m) => n + f(m), 0) / others.length;
  const city = l.city.name, low = l.items.reduce((m, b) => Math.min(m, b.reviews), Infinity), pct = (n: number) => Math.round(n) + '%';
  const rows: [string, string, string][] = [
    ['Typical rating', mk.rating.toFixed(1) + '\u2605', avg((m) => m.rating).toFixed(1) + '\u2605'],
    ['Typical number of reviews', fmt(Math.round(mk.reviews)), fmt(Math.round(avg((m) => m.reviews)))],
    ['Rated 4.8 or higher', pct(mk.top), pct(avg((m) => m.top))],
    s.emerg ? ['List 24/7 hours', pct(mk.h24), pct(avg((m) => m.h24))] : ['Open on weekends', pct(mk.weekend), pct(avg((m) => m.weekend))],
  ];
  const share = s.emerg ? mk.h24 : mk.weekend, usual = avg((m) => (s.emerg ? m.h24 : m.weekend)), d = Math.round(share) - Math.round(usual);
  const what = s.emerg ? 'list round-the-clock hours' : 'open on weekends';
  const lead = `Half of the ${l.found} ${s.low} we compared in ${city} have ${fmt(Math.round(mk.reviews))} or more reviews. ${pct(share)} ${what}, ${Math.abs(d) < 3 ? 'about the same as' : d > 0 ? `${d} points more than` : `${-d} points fewer than`} in the other ${others.length} cities we cover. It took a score of ${rankScore(l.items[9]).toFixed(2)} to make this Top 10, and #1 scored ${rankScore(l.items[0]).toFixed(2)}.`;
  return {
    html: `<section class="market" aria-labelledby="market-h"><h2 id="market-h">How ${esc(city)} ${esc(s.low)} compare</h2><p>${esc(lead)}</p>` +
      `<table><thead><tr><th scope="col"><span class="sr">Measure</span></th><th scope="col">${esc(city)}</th><th scope="col">Other cities</th></tr></thead><tbody>` +
      rows.map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('') + '</tbody></table>' +
      `<p class="market-fine">Our count of ${l.found} ${esc(s.low)} in ${esc(city)}, from their public Google listings. Typical means the middle business: half are above it, half below. Shares of opening hours count the ones that list hours on Google. <a href="/data/">See every city</a>.</p></section>`,
    faq: [`How many reviews should a good ${s.one} in ${city} have?`, `Everyone on this Top 10 has at least ${fmt(low)} Google reviews. Across all ${l.found} ${s.low} we compared in ${city}, the middle one has ${fmt(Math.round(mk.reviews))}.`],
  };
}

// =============================================================== DATA (/data/ and its CSV): our own numbers for every city, recalculated on every build
export function marketRows() {
  return model().live.filter((l) => l.kind === 'city' && l.market && l.items.length >= 10).map((l) => ({
    l, city: `${l.city.name}, ${l.state.abbr}`, n: l.found, rating: l.market!.rating, reviews: l.market!.reviews, top: l.market!.top, h24: l.market!.h24, weekend: l.market!.weekend,
    cut: rankScore(l.items[9]), first: rankScore(l.items[0]) }));
}
/** The day the data page last changed (its numbers move with every check). */
export const dataChanged = () => latest(marketRows().map((r) => r.l.checked));
export function pData(): Page {
  const rows = marketRows(), checked = latest(rows.map((r) => r.l.checked)), month = monthYear(checked);
  const cities = [...new Map(rows.map((r) => [r.l.city, r.city])).entries()];
  const trades = SERVICES.map((s) => {
    const rs = rows.filter((r) => r.l.svc === s), all = [...new Map(rs.flatMap((r) => r.l.market!.all).map((b) => [b.id, b])).values()], timed = all.filter((b) => b.hours);
    return { s, rs, n: all.length, rating: all.length ? median(all.map((b) => b.rating)) : 0, reviews: all.length ? median(all.map((b) => b.reviews)) : 0,
      h24: timed.length ? 100 * timed.filter((b) => is247(b.hours)).length / timed.length : 0, weekend: timed.length ? 100 * timed.filter((b) => opensWeekend(b.hours)).length / timed.length : 0,
      by: [...rs].sort((a, b) => b.cut - a.cut || b.first - a.first) };
  }).filter((t) => t.rs.length >= 3);
  const byRev = [...trades].sort((a, b) => b.reviews - a.reviews), byH = [...trades].sort((a, b) => b.h24 - a.h24), hi = byRev[0], lo = byRev[byRev.length - 1];
  const cityCut = cities.map(([c, name]) => { const r = rows.filter((x) => x.l.city === c); return { c, name, k: r.length, cut: r.reduce((n, x) => n + x.cut, 0) / r.length }; }).filter((x) => x.k >= 5).sort((a, b) => b.cut - a.cut);
  const hard = cityCut[0], easy = cityCut[cityCut.length - 1], p = (n: number) => Math.round(n) + '%';
  const facts = [
    `<b>${esc(cap(hi.s.low))} have the most reviews.</b> The typical one has ${fmt(Math.round(hi.reviews))} Google reviews. The typical ${esc(lo.s.one)} has ${fmt(Math.round(lo.reviews))}.`,
    `<b>${esc(hard.name)} is the hardest city to rank in.</b> It takes an average score of ${hard.cut.toFixed(2)} to make a Top 10 there, against ${easy.cut.toFixed(2)} in ${esc(easy.name)}.`,
    `<b>${esc(cap(byH[0].s.low))} are the most likely to be open 24/7.</b> Of those that list hours on Google, ${p(byH[0].h24)} are open around the clock. For ${esc(byH[byH.length - 1].s.low)} it is ${p(byH[byH.length - 1].h24)}.`,
  ];
  const h1 = 'Home service ratings by city', segs = ['data'], trail: Trail = [...tHome(), ['Data', segs]];
  const cell = (c: City, s: Service) => { const r = rows.find((x) => x.l.city === c && x.l.svc === s); return `<td class="num">${r ? `<a href="${href(listSegs(r.l))}">${r.cut.toFixed(2)}</a>` : '\u2013'}</td>`; };
  const html = '<div class="wrap data-page">' +
    `<header class="page-head"><h1 class="title">${h1}</h1><p class="lead">How local plumbers, roofers, movers and more compare in ${cities.length} US cities. We calculate these numbers from the public Google ratings, review counts and hours of the businesses we rank.</p>` +
    `<p class="market-fine">Last checked <time datetime="${checked}">${longDate(checked)}</time>. Free to use with a link to ${BRAND}. <a href="/data/home-pros-by-city.csv" download>Download the data (CSV)</a></p></header>` +
    `<section><h2>What stands out in ${esc(month)}</h2><ul class="data-facts">${facts.map((f) => `<li>${f}</li>`).join('')}</ul></section>` +
    `<section><h2>By trade</h2><div class="tbl-wrap"><table><thead><tr><th>Trade</th><th>Businesses</th><th>Typical rating</th><th>Typical reviews</th><th>List 24/7 hours</th><th>Open weekends</th></tr></thead><tbody>` +
      trades.map((t) => `<tr><td><a href="${href([t.s.slug])}">${esc(t.s.title)}</a></td><td class="num">${fmt(t.n)}</td><td class="num">${t.rating.toFixed(1)}\u2605</td><td class="num">${fmt(Math.round(t.reviews))}</td><td class="num">${p(t.h24)}</td><td class="num">${p(t.weekend)}</td></tr>`).join('') + '</tbody></table></div></section>' +
    `<section><h2>Score needed to make the Top 10</h2><p>The score of the business in 10th place. A higher number means a more competitive list. Tap a score to see the list.</p><div class="tbl-wrap"><table class="data-grid"><thead><tr><th>City</th>${trades.map((t) => `<th>${esc(t.s.btn)}</th>`).join('')}</tr></thead><tbody>` +
      cities.map(([c, name]) => `<tr><td><a href="${href(cSegs(c))}">${esc(name)}</a></td>${trades.map((t) => cell(c, t.s)).join('')}</tr>`).join('') + '</tbody></table></div></section>' +
    `<section><h2>How to read this</h2><p>Typical means the middle business: half are above it and half below. Businesses counts each one we compared after removing closed ones, duplicates and companies whose main category is another trade. Shares of opening hours count only businesses that list hours on Google. Score = (rating × reviews + 4.3 × 60) ÷ (reviews + 60), less up to 0.09 for businesses that list other trades. <a href="/how-we-rank/">See the full method</a>.</p></section>` +
    crumbs(trail) + '</div>';
  const desc = `Typical Google rating, review count and opening hours for 10 home service trades in ${cities.length} US cities, and the score it takes to make each Top 10.`;
  return { html, seo: { segs, title: `Home Service Ratings by City: ${month} Data`, desc, h1, index: true, lastmod: checked, ctx: ctx(null, null),
    ld: [bcLD(trail), { '@context': 'https://schema.org', '@type': 'Dataset', name: `${h1}, ${month}`, description: desc, url: abs(segs), dateModified: checked, isAccessibleForFree: true,
      creator: { '@type': 'Organization', name: BRAND, url: SITE_URL + '/' }, spatialCoverage: 'United States', variableMeasured: ['Median Google rating', 'Median Google review count', 'Share open 24/7', 'Share open on weekends', 'Score needed to make the Top 10'],
      distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: SITE_URL + '/data/home-pros-by-city.csv' }] }] } };
}

// =============================================================== BUSINESS
/** Up to 5 Google Maps photos: one big, the rest as thumbnails. Tapping any opens the lightbox. */
function gallery(b: Business, s: Service) {
  const ph = b.gphotos!;
  // Their Google Maps profile, on every page with photos. Mobile or hidden-address businesses get a link by listing ID, so our page never holds their map point
  const to = b.noAddress || servesArea(b) || !b.mapsUrl ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.name)}&query_place_id=${encodeURIComponent(b.id)}` : b.mapsUrl;
  const btn = (i: number, w: number, h: number, cls: string) =>
    `<button type="button" class="${cls}" data-gi="${i}" data-main="${esc(gsize(ph[i], 1000, 625))}" data-full="${esc(gsize(ph[i], 1600, 1200))}" aria-label="Open photo ${i + 1} of ${ph.length}">` +
    `<img src="${esc(gsize(ph[i], w, h))}" width="${w}" height="${h}" alt="${esc(b.name)}, photo ${i + 1}" referrerpolicy="no-referrer"${i === 0 ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}></button>`;
  const main = btn(0, 1000, 625, 'gal-main').replace('</button>', ph.length > 1 ? `<span class="gal-count">${svg('copy')}${ph.length} photos</span></button>` : '</button>');
  return `<div class="gal${ph.length > 1 ? ' has-thumbs' : ' gal-one'}" data-gallery data-title="${esc(b.name)}">${main}` +
    (ph.length > 1 ? `<div class="gal-thumbs" style="--n:${ph.length - 1}">${ph.slice(1).map((_, k) => btn(k + 1, 240, 180, 'gal-th')).join('')}</div>` : '') +
    // Shown instead if every photo turns out to be broken
    `<template class="gal-fallback"><div class="biz-photo">${slot(fbOf(b, s).src, fbOf(b, s).alt, 0, { sizes: '(min-width:700px) 660px, 100vw' })}</div></template>` +
    `</div><p class="photo-note" data-gal-note>${ph.length === 1 ? 'Photo' : ph.length + ' photos'} via <a href="${esc(to)}" target="_blank" rel="noopener nofollow">Google Maps<span class="sr"> (opens in a new tab)</span></a></p>`;
}

// Two live businesses with the same name in the same city (branches): add the ZIP to the title so each is unique
let SAME: Set<string> | null = null;
const sameName = (b: Business) => {
  if (!SAME) {
    const c = new Map<string, number>(); for (const x of model().pros) { const k = x.name.toLowerCase() + '|' + x.st + '|' + x.city; c.set(k, (c.get(k) || 0) + 1); }
    SAME = new Set([...c].filter(([, n]) => n > 1).map(([k]) => k));
  }
  return SAME.has(b.name.toLowerCase() + '|' + b.st + '|' + b.city);
};

export function pPro(b: Business): Page {
  const s = SERVICE[b.service], st = STATES.find((x) => x.slug === b.st)!, city = st.cityBy[b.city];
  const h = b.hood ? city.hoodBy[b.hood] : null;
  const ranks = model().ranksBy.get(b.id) || [];
  // Businesses added in the admin get a page even when they aren't on a Top 10: a plain listing, no rank shown.
  const ranked = ranks.length > 0;
  const main: List | null = ranked ? ranks[0].list : cityList(st, city, s), segs = pSegs(b);
  // Breadcrumb: its own area when that has pages; otherwise the city of the list it ranks on (e.g. Tempe -> Phoenix)
  const trail: Trail = [...(h && hoodLive(h) ? tHood(h) : liveServicesInCity(city).length ? tCity(city) : main ? tCity(main.city) : liveCities(st).length ? tState(st) : tHome()), [b.name, segs]];
  const noReviews = !b.reviews;
  const area = (h ? h.name + ', ' : '') + city.name + ', ' + st.abbr;
  const where = h ? `${h.name} in ${city.name}` : city.name;
  const rv = fmt(b.reviews), rt = b.rating.toFixed(1);
  const firstRank = ranks[0];
  const about = b.description || (noReviews ? `${b.name} is a ${oneOf(b)} based in ${where}, ${st.abbr}.${is247(b.hours) ? ' It is open 24 hours a day.' : opensWeekend(b.hours) ? ' It is open on weekends.' : ''}` : !ranked
    ? [`${b.name} is a ${oneOf(b)} based in ${where}, ${st.abbr}. Across ${rv} Google review${b.reviews === 1 ? '' : 's'} it holds a ${rt} rating${is247(b.hours) ? ', and it is open 24 hours a day' : ''}.`,
      `${b.name} is a ${oneOf(b)} located in ${where}, ${st.abbr}, with ${rv} Google review${b.reviews === 1 ? '' : 's'} averaging ${rt} stars${opensWeekend(b.hours) ? '. It is open on weekends' : ''}.`][hash(b.id) % 2] : [
    `${b.name} is a ${oneOf(b)} based in ${where}, ${st.abbr}. Across ${rv} Google review${b.reviews === 1 ? '' : 's'} it holds a ${rt} rating${is247(b.hours) ? ', and it is open 24 hours a day' : ''}.`,
    `${b.name} is based in ${city.name}. It has ${rv} review${b.reviews === 1 ? '' : 's'} averaging ${rt} stars and ranks #${firstRank.rank} of the 10 best ${s.low} in ${firstRank.list.hood ? firstRank.list.hood.name : 'all of ' + city.name}.`,
    `${b.name} earns its place with a ${rt} average from ${rv} review${b.reviews === 1 ? '' : 's'}. The business is located in ${where}${opensWeekend(b.hours) ? ' and is open on weekends' : ''}.`,
  ][hash(b.id) % 3]);
  const isSample = b.id.startsWith('sample-');
  const areaOnly = servesArea(b);
  // Directions: Google's place ID pins the exact listing. Sample businesses don't exist on Google, so they use their coordinates.
  // Service-area listings never get a directions link: it would reveal the street or the map pin.
  const maps = areaOnly ? '' : 'https://www.google.com/maps/dir/?api=1&destination=' +
    (isSample || !b.id.startsWith('ChIJ')
      ? encodeURIComponent(b.lat && b.lng ? `${b.lat},${b.lng}` : `${b.street}, ${city.name}, ${st.abbr} ${b.zip}`)
      : encodeURIComponent(`${b.name}, ${b.street}, ${city.name}, ${st.abbr} ${b.zip}`) + '&destination_place_id=' + encodeURIComponent(b.id));
  const rankLi = (r: (typeof ranks)[number]) =>
    `<li><a href="${href(listSegs(r.list))}">${medal(r.rank)}<span>#${r.rank} of the 10 best ${esc(rankPhrase(r.list))}</span></a></li>`;
  // First 8 lists show as plain links; any remainder folds away so the page stays short on phones
  const rankHtml = ranks.slice(0, 8).map(rankLi).join('') + (ranks.length > 8
    ? `<li class="ranks-more"><details><summary>Show ${ranks.length - 8} more list${ranks.length - 8 === 1 ? '' : 's'}</summary><ul class="ranks">${ranks.slice(8).map(rankLi).join('')}</ul></details></li>` : '');
  const cats = b.categories.filter((c) => c && c !== b.category);
  const status = `<span class="status" data-hours='${esc(JSON.stringify(b.hours))}' data-tz="${tzAt(st, b.lat, b.lng)}">${esc(hoursLines(b.hours)[0])}</span>`;
  const media = b.photo
    ? `<div class="gal gal-one"><span class="gal-main photo-slot v0"><img src="${esc(b.photo)}" alt="${esc(b.name)}" fetchpriority="high"></span></div>`
    : b.gphotos?.length
      ? gallery(b, s)
      : `<div class="biz-photo">${slot(fbOf(b, s).src, fbOf(b, s).alt, 0, { eager: true, sizes: '(min-width:960px) 600px, 100vw' })}</div>`;
  // Contact card: first thing after the name on phones, a sticky right column on desktop.
  const card = '<aside class="pro-card" aria-label="Contact">' +
    `<div class="pc-status">${status}</div>` +
    `<a class="call" href="${telHref(b.phone)}">${svg('phone')}<span>Call</span><small>${esc(b.phone)}</small></a>` +
    `<button class="pc-copy" type="button" data-copy="${esc(b.phone)}" aria-label="Copy phone number ${esc(b.phone)}">${svg('copy')}Copy number</button>` +
    // Secondary actions: one light row of icons, so the Call button stays the only big button
    '<div class="pc-quick">' +
      (maps ? `<a class="qa" href="${esc(maps)}" target="_blank" rel="noopener">${svg('route')}<span>Directions</span></a>` : '') +
      (b.website ? `<a class="qa" href="${esc(b.website)}" target="_blank" rel="nofollow noopener">${svg('globe')}<span>Website</span></a>` : '') +
      saveBtn(b, s, 'qa save-btn', 'Save') +
      shareBtn(ranked ? `${b.name}: ${b.rating.toFixed(1)}★ from ${fmt(b.reviews)} Google review${b.reviews === 1 ? '' : 's'}, #${firstRank.rank} of the 10 best ${rankPhrase(firstRank.list)}`
        : noReviews ? `${b.name}, ${oneOf(b)} in ${city.name}, ${st.abbr}` : `${b.name}: ${b.rating.toFixed(1)}★ from ${fmt(b.reviews)} Google review${b.reviews === 1 ? '' : 's'}, ${oneOf(b)} in ${city.name}, ${st.abbr}`, 'Share', 'qa') +
    '</div>' +
    `<div class="pc-row"><span class="lbl">${svg('clock')}Hours</span>${hoursLines(b.hours).map((l) => `<span class="pc-line">${esc(l)}</span>`).join('')}</div>` +
    (areaOnly
      ? `<div class="pc-row"><span class="lbl">${svg('pin')}Service area</span><span class="pc-line"><b>${esc((b.servesText || serveLabel(areaOf(b))))}</b></span><span class="pc-line">Mobile service. They come to your location.</span></div>`
      : `<div class="pc-row"><span class="lbl">${svg('pin')}Address</span><span class="pc-line"><b>${esc(b.street)}</b></span><span class="pc-line">${esc(area.replace(', ' + st.abbr, '') + ', ' + st.abbr + ' ' + b.zip)}</span></div>`) +
  '</aside>';
  const topRank = ranks[0];
  // Other businesses from the same list, closest first
  const nearby = !main ? [] : main.items.filter((x) => x.id !== b.id).map((x) => ({ x, rank: main.items.indexOf(x) + 1, mi: !areaOnly && !servesArea(x) && b.lat && x.lat ? miles([b.lat, b.lng], [x.lat, x.lng]) : 999 }))
    .sort((p, q) => p.mi - q.mi).slice(0, 3);
  const alsoIn = liveServicesInCity(city).filter((x) => x !== s);
  const citySpecs = liveSpecs(city, s).slice(0, 8);
  const hoodLists = h ? liveServicesInHood(h).filter((x) => hoodList(st, city, h, x)).slice(0, 8) : [];
  const html = '<div class="wrap pro">' + (ranked && main ? back(listSegs(main), 'Back to the list') : !ranked && liveServicesInCity(city).length ? back(cSegs(city), `Home pros in ${city.name}`) : back(trail[trail.length - 2][1], trail.length > 2 ? 'Back' : 'Home')) +
    '<div class="pro-grid">' +
      `<header class="biz pro-head">${ranked ? `<a class="pro-kicker" href="${href(listSegs(topRank.list))}">${medal(topRank.rank)}<span>#${topRank.rank} of the 10 best ${esc(rankPhrase(topRank.list).replace(' in all of ', ' in '))}</span>${svg('next')}</a>` : `<p class="pro-kicker is-feat"><span class="feat-mark">${ROSETTE}</span><span>Featured on ${BRAND}</span></p>`}` +
        `<h1>${esc(b.name)}</h1>` +
        `<div class="meta">${noReviews ? '<span>No Google reviews yet</span>' : `${stars(b.rating)}<b>${rt}</b><span>(${rv} Google review${b.reviews === 1 ? '' : 's'})</span>`}<span>${esc(cap(oneOf(b)))} in ${esc(h ? h.name + ', ' + city.name : city.name)}</span></div>` +
        (ranked ? `<div class="r-tags">${tradeTag(b, s)}</div>` : '') +
      '</header>' +
      card +
      `<div class="pro-media">${media}</div>` +
      '<div class="pro-body">' +
        `<section class="section"><h2>About</h2><p class="pro-about">${esc(about)}</p><p class="pro-fine">${noReviews ? 'Details' : 'Rating and review count'} come from Google Maps. Last checked <time datetime="${b.checked}">${longDate(b.checked)}</time>.</p></section>` +
        (ranked ? `<section class="section"><h2>Where it ranks</h2><ul class="ranks">${rankHtml}</ul></section>` : '') +
        // Services as chips only when there is more than the main one (already in the header); else just "Good to know"
        (cats.length ? `<section class="section"><h2>What they do</h2><ul class="services">${[b.category, ...cats].map((c) => `<li>${esc(cap(c))}</li>`).join('')}</ul>` +
          (b.features?.length ? `<h3 class="sub-h">Good to know</h3><ul class="features">${b.features.map((f) => `<li>${svg('check')}${esc(f)}</li>`).join('')}</ul>` : '') + '</section>'
          : b.features?.length ? `<section class="section"><h2>Good to know</h2><ul class="features">${b.features.map((f) => `<li>${svg('check')}${esc(f)}</li>`).join('')}</ul></section>` : '') +
        // Featured pages (not on a Top 10) don't send their visitors to competitors

        (ranked && nearby.length && main ? `<section class="section"><h2>${ranked ? 'Other top' : 'Top'} ${esc(s.low)} nearby</h2><ul class="mini-list">${nearby.map(({ x, rank, mi }) =>
          `<li><a href="${href(pSegs(x))}">${medal(rank)}<span><b>${esc(x.name)}</b><small>${x.rating.toFixed(1)} ★ · ${fmt(x.reviews)} reviews${mi < 50 ? ` · ${mi < 1 ? 'under 1' : Math.round(mi)} mi away` : ''}</small></span></a></li>`).join('')}<li><a class="mini-all" href="${href(listSegs(main))}">${nwLast('See all 10 best ' + rankPhrase(main).replace(' in all of ', ' in '), svg('arrow'))}</a></li></ul></section>` : '') +
        (alsoIn.length ? `<section class="section"><h2>More top 10s in ${esc(city.name)}</h2><ul class="chips also-in">${alsoIn.map((x) => chip([...cSegs(city), x.slug], x.title.replace('Garage Door Companies', 'Garage Doors').replace(' Companies', '').replace(' Contractors', ''), x.slug)).join('')}</ul></section>` : '') +
        (citySpecs.length ? `<section class="section"><h2>${esc(s.title)} specialties in ${esc(city.name)}</h2><ul class="chips">${citySpecs.map((x) => chip(listSegs(x), x.spec!.title, 'check')).join('')}</ul></section>` : '') +
        (hoodLists.length && h ? `<section class="section"><h2>Top 10s near ${esc(h.name)}</h2><ul class="chips">${hoodLists.map((x) => chip([...hSegs(h), x.slug], x.title, x.slug)).join('')}</ul></section>` : '') +
        (!ranked || nearby.length || !main ? '' : `<p class="compare-line"><a href="${href(listSegs(main))}">Compare the ${ranked ? 'other ' : ''}top ${esc(s.low)} in ${nwLast(main.hood ? main.hood.name : city.name, svg('arrow'))}</a></p>`) +
        `<p class="owner-line">Is this your business? ${ranked ? `<a href="/badges/?b=${esc(b.slug)}">Get your Top 10 badge</a>` : `<a href="/badges/?b=${esc(b.slug)}">Get your badge</a>`} \u00b7 <a href="/update-business/?b=${esc(b.slug)}">Update your listing</a></p>` +
      '</div>' +
    '</div>' +
    crumbs(trail) +
    // Phones and tablets: a call bar at the bottom whenever the main Call button is off screen
    // Directions on the left, Call on the right (where the thumb rests)
    `<div class="callbar" id="callbar" hidden>${maps ? `<a class="btn" href="${esc(maps)}" target="_blank" rel="noopener" aria-label="Directions to ${esc(b.name)}">${svg('route')}<span>Directions</span></a>` : ''}` +
    `<a class="call" href="${telHref(b.phone)}" aria-label="Call ${esc(b.name)}, ${esc(b.phone)}">${svg('phone')}<span>Call</span><small>${esc(b.phone)}</small></a></div>` +
    '</div>';
  const biz: Record<string, unknown> = {
    '@context': 'https://schema.org', '@type': s.schema, '@id': abs(segs) + '#business', name: b.name, telephone: b.phone,
    url: b.website || abs(segs),
    address: postalLD(b),
    ...(!areaOnly && b.lat && b.lng ? { geo: { '@type': 'GeoCoordinates', latitude: b.lat, longitude: b.lng } } : {}),
    ...(hoursLD(b.hours) ? { openingHours: hoursLD(b.hours) } : {}),
    areaServed: areaOnly ? areaServedLD(areaOf(b)) : { '@type': 'City', name: city.name + ', ' + st.abbr },
    ...(b.gphotos?.length && !b.photo ? { image: b.gphotos.map((u) => gsize(u, 1200, 900)) } : b.photo ? { image: SITE_URL + b.photo } : {}),
  };
  return { html, seo: {
    segs, title: proTitle({ name: b.name, city: city.name, zip: !areaOnly && sameName(b) ? b.zip : undefined, rating: b.rating, reviews: b.reviews, trade: cap(oneOf(b)) }),
    desc: proDesc({ name: b.name, city: city.name, st: st.abbr, trade: oneOf(b), rating: b.rating, reviews: b.reviews, checked: b.checked, zip: !areaOnly && sameName(b) ? b.zip : undefined, hideDirections: areaOnly }),
    h1: b.name, index: proIndexed(b), lastmod: proChanged(b), ...(main ? { share: listSegs(main) } : {}), image: b.photo || (b.gphotos?.length ? gsize(b.gphotos[0], 1200, 900) : s.photo), ctx: ctx(s.slug, h && liveHoods(city, s).includes(h) ? hSegs(h) : cSegs(city)),
    ld: [bcLD(trail), biz],
  } };
}

// =============================================================== ALL PAGES
export interface PageRef { index?: boolean; /* false = noindex: left out of sitemaps and search engine pings */ segs: string[]; kind: string; render: () => Page; sitemap: string; lastmod?: string }

/** Every page on the site, with the sitemap file it belongs to. Nothing that isn't live is listed. */
export function allPages(): PageRef[] {
  const out: PageRef[] = [];
  const m = model();
  // Sitemap dates: the last real change (see listChanged in model.ts). Hubs take the newest change among their lists.
  const all = [...m.live, ...m.h24];
  const lm = (keep: (l: List) => boolean) => latest(all.filter(keep).map(listChanged));
  for (const s of SERVICES) if (STATES.some((st) => liveCitiesForService(st, s).length)) out.push({ segs: [s.slug], kind: 'Service hub', render: () => pService(s), sitemap: 'main', lastmod: lm((l) => l.svc === s) });
  for (const st of liveStates()) {
    out.push({ segs: sSegs(st), kind: 'State hub', render: () => pState(st), sitemap: st.slug, lastmod: lm((l) => l.state === st) });
    for (const s of SERVICES) if (liveCitiesForService(st, s).length) {
      out.push({ segs: [st.slug, s.slug], kind: 'State + service', render: () => pStateService(st, s), sitemap: st.slug, lastmod: latest(liveCitiesForService(st, s).map((c) => listChanged(cityList(st, c, s)!))) });
    }
    for (const city of liveCities(st)) {
      out.push({ segs: cSegs(city), kind: 'City hub', render: () => pCity(city), sitemap: st.slug, lastmod: lm((l) => l.city === city && !l.hood) });
      for (const h of liveHoods(city)) out.push({ index: INDEX_PAGES.neighborhoods, segs: hSegs(h), kind: 'Neighborhood hub', render: () => pHood(h), sitemap: st.slug, lastmod: lm((l) => l.hood === h) });
    }
  }
  for (const l of m.live) out.push({ index: listIndexed(l), segs: listSegs(l), kind: l.kind === 'spec' ? 'Specialty Top 10' : l.hood ? 'Neighborhood Top 10' : 'City Top 10', render: () => pList(l), sitemap: l.state.slug, lastmod: listChanged(l) });
  for (const l of m.h24) out.push({ index: listIndexed(l), segs: listSegs(l), kind: '24-hour Top 10', render: () => pList(l), sitemap: l.state.slug, lastmod: listChanged(l) });
  for (const b of m.pros) out.push({ index: proIndexed(b), segs: pSegs(b), kind: 'Business page', render: () => pPro(b), sitemap: b.st + '-pros', lastmod: proChanged(b) });
  return out;
}

// =============================================================== FOOTER
export function footerData() {
  const sts = liveStates();
  const cities = sts.flatMap((st) => liveCities(st));
  const hoods = cities.flatMap((c) => liveHoods(c));
  return {
    services: SERVICES.filter((s) => STATES.some((st) => liveCitiesForService(st, s).length)),
    states: sts.map((st) => ({ st, cities: liveCities(st) })),
  };
}
