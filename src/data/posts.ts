// The blog (/blog/). Each post is a "10 directories" list: one for homeowners (who = 'home') and one for owners (who = 'biz') per trade.
// To add a post: add its directories to DIRS (screenshot in public/images/directories/<id>-600.webp and -1200.webp, 2:1), then add it to POSTS.
// Uploading a change to this file tells Bing and Google by itself (.github/workflows/blog.yml).
// `checked` = the day the facts were last checked against each site. Move it only after really checking them again.

export interface Dir { name: string; find: string; join: string; cost: string; costHome: string; ads: string }
export const DIRS: Record<string, Dir> = {
  homepros10: { name: 'HomePros10', find: '/', join: '/free-listing/?add', cost: 'Free', costHome: 'Free, no sign-up', ads: 'No. Nobody can pay to move up' },
  google: { name: 'Google Maps', find: 'https://www.google.com/maps', join: 'https://business.google.com/us/business-profile/', cost: 'Free', costHome: 'Free', ads: 'Ads can show above the results' },
  yelp: { name: 'Yelp', find: 'https://www.yelp.com/', join: 'https://business.yelp.com/', cost: 'Free page, paid ads', costHome: 'Free', ads: 'Ads can show above the results' },
  angi: { name: 'Angi', find: 'https://www.angi.com/', join: 'https://signup.angi.com/pro', cost: 'Free profile, paid leads', costHome: 'Free', ads: 'Pros can pay for leads and ads' },
  thumbtack: { name: 'Thumbtack', find: 'https://www.thumbtack.com/', join: 'https://www.thumbtack.com/pro', cost: 'Free profile, pay per lead', costHome: 'Free', ads: 'Pros pay for leads' },
  bbb: { name: 'Better Business Bureau', find: 'https://www.bbb.org/', join: 'https://www.bbb.org/get-listed', cost: 'Free profile, paid accreditation', costHome: 'Free', ads: 'Accreditation is paid' },
  nextdoor: { name: 'Nextdoor', find: 'https://nextdoor.com/', join: 'https://business.nextdoor.com/en-us/getting-started/business-page', cost: 'Free page, paid ads', costHome: 'Free account', ads: 'Ads show in the feed' },
  houzz: { name: 'Houzz', find: 'https://www.houzz.com/professionals', join: 'https://pro.houzz.com/pro', cost: 'Free profile, paid upgrades', costHome: 'Free', ads: 'Pros can pay for better placement' },
  bing: { name: 'Bing Maps', find: 'https://www.bing.com/maps', join: 'https://www.bing.com/forbusiness', cost: 'Free', costHome: 'Free', ads: 'Ads can show in the results' },
  phcc: { name: 'PHCC', find: 'https://www.phccweb.org/tools-resources/find-a-contractor/', join: 'https://www.phccweb.org/join', cost: 'Yearly dues', costHome: 'Free', ads: 'Members only' },
  acca: { name: 'ACCA', find: 'https://hvac-contractors.acca.org/locator', join: 'https://www.acca.org/join', cost: 'Yearly dues', costHome: 'Free', ads: 'Members only' },
  nate: { name: 'NATE', find: 'https://natex.org/homeowner/find-a-contractor-with-nate-certified-technicians/find-a-contractor-with-nate-certified-technicians', join: 'https://natex.org/category/contractor/join-the-c3-program', cost: 'Free with certified techs', costHome: 'Free', ads: 'Certified teams only' },
  trane: { name: 'Trane', find: 'https://www.trane.com/residential/en/dealer-locator/', join: 'https://www.trane.com/residential/en/for-dealers/', cost: 'For Trane dealers', costHome: 'Free', ads: 'Trane dealers only' },
  gaf: { name: 'GAF', find: 'https://www.gaf.com/en-us/roofing-contractors/residential', join: 'https://www.gaf.com/en-us/roofer-certification', cost: 'Needs GAF certification', costHome: 'Free', ads: 'GAF-certified roofers only' },
  'owens-corning': { name: 'Owens Corning', find: 'https://www.owenscorning.com/en-us/roofing/contractors', join: 'https://www.owenscorning.com/roofing/rewards-program', cost: 'By invitation for top levels', costHome: 'Free', ads: 'Its network only' },
  nrca: { name: 'NRCA', find: 'https://nrca.net/', join: 'https://nrca.net/becomeamember', cost: 'Yearly dues', costHome: 'Free', ads: 'Members only' },
};
/** Names that differ for owners: the tool they sign up in. */
export const BIZ_NAME: Record<string, string> = { google: 'Google Business Profile', bing: 'Bing Places for Business' };

export interface Item { id: string; best: string; text: string; tip: string }
export interface Post {
  slug: string; who: 'home' | 'biz'; svc: string; published: string; checked: string;
  h1: string; title: string; desc: string; short: string; // short = one-line answer (also what AI assistants quote)
  intro: string; items: Item[]; stepsTitle: string; steps: [string, string][]; faq: [string, string][];
}
const D = '2026-12-26';
const i = (id: string, best: string, text: string, tip: string): Item => ({ id, best, text, tip });

export const POSTS: Post[] = [
  // ───────────────────────── Plumbers
  {
    slug: 'best-directories-to-find-a-plumber', who: 'home', svc: 'plumbers', published: D, checked: D,
    h1: '10 Best Directories to Find a Plumber', title: '10 Best Directories to Find a Plumber',
    desc: 'Where to find a good plumber near you: 10 plumber directories compared by cost, reviews and whether plumbers can pay to rank higher.',
    short: 'For a quick shortlist, start with HomePros10 or Google Maps. For a plumber from a trade group, use PHCC. For quotes without calling around, use Thumbtack or Angi.',
    intro: 'A burst pipe is a bad time to compare 40 websites. These are the plumber directories worth your time, what each one is good at, and which ones let plumbers pay to be seen first.',
    items: [
      i('homepros10', 'A short list you can trust fast', 'You pick your city and get 10 plumbers, not hundreds. They are ranked by one public formula: Google star rating, weighted by how many reviews back it up. So a 4.9 from 400 customers beats a 5.0 from 8. Every plumber is checked again on Google each week, and phone numbers are right there, with no form to fill in.', 'It covers a growing set of cities, not the whole country. If yours isn’t live yet, use Google Maps below.'),
      i('google', 'The most reviews in one place', 'Search “plumber near me” and you see ratings, hours, photos and distance on one map. For an emergency, the “Open now” filter saves you from calling closed shops.', 'Results marked “Sponsored” are ads. Sort your own shortlist by rating and review count together, not by who shows first.'),
      i('phcc', 'Plumbers from a trade association', 'PHCC is the Plumbing-Heating-Cooling Contractors Association. Type your ZIP code and its finder shows member companies near you. It’s a useful second check for bigger jobs such as a repipe or a new water heater.', 'Membership shows a company is active in its trade. It isn’t a rating, so read reviews as well.'),
      i('yelp', 'Long, detailed reviews', 'Yelp reviews often tell the whole story: what broke, how long the wait was, and what the bill looked like. Many plumbers also answer quote requests through the site.', 'Search the reviews for your own problem, such as “slab leak” or “tankless”, to find someone who does it often.'),
      i('angi', 'Comparing quotes for planned work', 'Angi (once called Angie’s List) lets you describe the job and hear back from plumbers. It also has cost guides, so you know roughly what a repair should run before anyone visits.', 'Your request can go to several companies, so expect a few calls. Use an email address and phone you’re happy to share.'),
      i('thumbtack', 'Getting prices without phone calls', 'You see profiles, reviews and often a starting price. Thumbtack says nobody calls or texts you until you message them first, which many people like better than filling in a form.', 'Send the same short description and photo to three plumbers. The answers are easier to compare.'),
      i('bbb', 'Checking for complaints', 'BBB profiles show a letter grade and past complaints, including how the company answered them. That is worth two minutes before a job that costs thousands.', 'The grade and “accredited” are different things. Accreditation is something a business applies and pays for.'),
      i('nextdoor', 'Asking your own neighbors', 'Members confirm their address, so advice comes from people nearby, often with the same age of house and the same pipes as yours.', 'Ask “who fixed your…?” instead of “any good plumber?”. You get names from people who really hired them.'),
      i('houzz', 'Bathroom and kitchen remodels', 'Houzz is built around projects and photos. If plumbing is part of a remodel, you can look at finished bathrooms and see who did them.', 'For a leak today, use another site on this list. Houzz shines for planned work.'),
      i('bing', 'A second map to compare', 'Bing Maps shows local plumbers with hours, phone numbers and ratings. It’s a quick way to double-check a phone number or address you found elsewhere.', 'If the details differ from Google’s, go with the ones on the plumber’s own website.'),
    ],
    stepsTitle: 'How to pick a plumber from any directory',
    steps: [['Look at rating and review count together', 'A 4.8 with hundreds of reviews tells you more than a 5.0 with six.'], ['Check the license', 'Most states have a free lookup. Search the company name or license number before big jobs.'], ['Ask for the price in writing', 'Get the call-out fee, the hourly rate and what is included before work starts.'], ['Call two or three', 'For anything that isn’t urgent, a second quote takes ten minutes.']],
    faq: [
      ['What is the best website to find a plumber?', 'It depends on what you need. HomePros10 is the fastest for a short, ranked list with no ads. Google Maps has the most reviews. PHCC is best for finding trade association members, and Thumbtack is good for comparing prices online.'],
      ['Which plumber directories don’t let companies pay to rank higher?', 'HomePros10 ranks every plumber with the same public formula, and nobody can pay to move up. PHCC’s finder lists its members. Google, Yelp, Angi and Houzz sell ads or paid placement next to their normal results.'],
      ['Is Angi free for homeowners?', 'Yes. Searching and asking for quotes is free for homeowners. Plumbers pay for leads and advertising.'],
      ['How do I find a 24-hour plumber?', 'Use “Open now” on Google Maps, or a 24-hour plumber list on HomePros10 if your city has one. Ask for the after-hours fee before they drive out.'],
      ['How do I know a plumber is licensed?', 'Look the company up on your state licensing board’s website. Directories don’t always check this, and HomePros10 doesn’t either, so each of our lists links to the state’s own lookup.'],
    ],
  },
  {
    slug: 'directories-to-list-your-plumbing-business', who: 'biz', svc: 'plumbers', published: D, checked: D,
    h1: '10 Directories to List Your Plumbing Business', title: '10 Directories to List Your Plumbing Business (Free and Paid)',
    desc: 'The 10 best plumbing directories for plumbers: which are free, which charge for leads, and the order to set them up in. With sign-up links.',
    short: 'Start with the free ones: Google Business Profile, HomePros10, Yelp, Bing Places, BBB and Nextdoor. Then test one paid lead site, and join PHCC if you want the trade association listing.',
    intro: 'Homeowners look for plumbers in more places than Google. These plumbing directories are real, active and open to US plumbers. Seven have a page you can set up for free, and we say plainly where the bill starts on the rest.',
    items: [
      i('homepros10', 'A free page with fair ranking', 'Paste your Google Maps link and your plumbing company gets its own page with your rating, hours, services and photos. The Top 10 for each city uses one public formula based on Google rating and review count. There are no paid spots, so a two-van shop with great reviews can rank above a big brand.', 'Your page is checked against Google every week. Keep Google up to date and this one follows.'),
      i('google', 'The one listing you can’t skip', 'This is what shows on Google Maps and in “plumber near me” searches. It’s free. Choose “Plumber” as your main category, add every service you offer, and post real job photos.', 'If customers don’t visit your address, Google’s rules say to hide it and set a service area instead.'),
      i('yelp', 'Customers ready to hire', 'Claiming your page is free. You can fix your details, add photos and answer reviews and messages. Yelp counted more than 74 million visitors a month in 2025.', 'Ads are optional. Fill in the free page and answer your reviews before you spend anything.'),
      i('phcc', 'Trade association credibility', 'Members of the Plumbing-Heating-Cooling Contractors Association appear in its Find a Contractor search. You usually join at local, state and national level together, and also get training and business help.', 'Dues vary by state. In 2024 the national rate for contractors without a state chapter was $558 a year, with a lower first-year rate.'),
      i('angi', 'Buying leads in a busy market', 'A basic profile is free and collects reviews. Steady leads cost money, and the price changes with the job type and the area. The same homeowner is often sent to several plumbers.', 'Track cost per booked job, not cost per lead. Speed matters: the first to call often wins.'),
      i('thumbtack', 'Filling gaps in the week', 'There is no membership fee. You set the jobs you want, your ZIP codes and a weekly budget, then pay when customers get in touch.', 'Switch off small jobs you don’t want first. Drain calls and repipes shouldn’t share one budget.'),
      i('bbb', 'Reassuring careful customers', 'A BBB profile is free, whether or not you’re accredited. Accreditation is a paid extra that adds the seal, more profile details and quote requests.', 'Answer every complaint, even old ones. Your reply is public.'),
      i('nextdoor', 'Word of mouth near your jobs', 'A Business Page is free to claim. Neighbors recommend plumbers there every day, and those recommendations show on your page.', 'After a good job, ask the customer to recommend you on Nextdoor. One street often leads to three more jobs.'),
      i('bing', 'Five minutes of work', 'Bing Places is free and can copy your Google profile, so there’s almost nothing to type. Your listing then shows on Bing search and Bing Maps.', 'Fix any mistakes on Google first. The import copies those too.'),
      i('houzz', 'Bathroom and kitchen work', 'A free basic profile puts you in Houzz’s Find Professionals directory, searchable by ZIP code. It suits plumbers who do remodels more than emergency calls.', 'Upload finished bathrooms, not pipes. Read the contract terms before buying the paid software.'),
    ],
    stepsTitle: 'What to do first',
    steps: [['Finish your Google Business Profile', 'Most other listings copy from it or are compared with it.'], ['Use the same name, address and phone everywhere', 'Small differences confuse customers and search engines.'], ['Add the free listings', 'HomePros10, Bing Places, Yelp, BBB and Nextdoor together take about an afternoon.'], ['Ask every happy customer for a Google review', 'It helps on Google and on every list that uses Google ratings.'], ['Test one paid site for 60 days', 'Keep it only if the booked jobs pay for it.']],
    faq: [
      ['Where can I list my plumbing business for free?', 'Google Business Profile, HomePros10, Yelp, Bing Places, BBB, Nextdoor and Houzz all have a free page. Angi and Thumbtack have free profiles too, but you pay for leads.'],
      ['How do plumbers get on HomePros10?', 'Paste your Google Maps link on the “Add your business” page. Your own page is usually live within an hour. The Top 10 is worked out automatically from Google rating and review count, and it can’t be bought.'],
      ['Are plumbing directories good for SEO?', 'They help people and search engines confirm that your business is real and where you work, and many show up on page one themselves. They don’t replace a good website or steady Google reviews.'],
      ['How many directories should a plumber be on?', 'Ten good ones, kept up to date, beat a hundred you forget about. Start with the free ones on this list.'],
      ['Is Angi or Thumbtack better for plumbers?', 'Thumbtack gives you more control over budget and job types and has no membership fee. Angi is widely known, but leads are often shared with other companies. Test one at a time and compare the cost per booked job.'],
    ],
  },
  // ───────────────────────── HVAC
  {
    slug: 'best-directories-to-find-an-hvac-contractor', who: 'home', svc: 'hvac', published: D, checked: D,
    h1: '10 Best Directories to Find an HVAC Contractor', title: '10 Best Directories to Find an HVAC Contractor',
    desc: 'Need AC repair or a new furnace? 10 HVAC directories compared, including ACCA and NATE finders for certified heating and cooling contractors.',
    short: 'For AC or furnace repair today, start with HomePros10 or Google Maps. For a new system, check ACCA for quality installation and NATE for certified technicians.',
    intro: 'A repair and a new system are two different searches. For a repair you want someone good, close and open. For a replacement you want someone who sizes and installs it properly. This list covers both.',
    items: [
      i('homepros10', 'The 10 best-rated HVAC companies in your city', 'Pick your city and see 10 heating and cooling companies in order. The ranking is a public formula: Google rating, weighted by the number of reviews. Companies can’t pay for a spot or a better position, and each one is checked again on Google every week.', 'Not every city is live yet. The lists don’t check licenses, so use the state lookup linked on each list.'),
      i('google', 'Who is open right now', 'When the AC dies in July, search “AC repair” and tap “Open now”. You see hours, reviews and distance at once.', 'Look for reviews from the last few months. A company can change a lot in two years.'),
      i('acca', 'A new system installed right', 'ACCA is the Air Conditioning Contractors of America, the group that writes the installation standards. Its finder searches by ZIP code, and you can show only contractors who offer Quality Installation (QI) checks.', 'You can send one request to up to three companies at once. Ask each if they do a load calculation before quoting.'),
      i('nate', 'Certified technicians', 'NATE is a nonprofit that tests HVAC technicians. Its finder shows companies that employ NATE-certified techs, and you can also check a technician’s NATE ID.', 'A company can have certified and uncertified techs. Ask for a certified one when you book.'),
      i('trane', 'Homes that already have a Trane', 'Trane’s dealer finder shows local companies trained on its systems. It says every Trane Comfort Specialist has a Google rating of 4.6 or higher and renews the title each year.', 'Have another brand? Carrier, Lennox and others have a dealer finder on their own site.'),
      i('yelp', 'Stories about repairs and prices', 'Reviews on Yelp often mention what was replaced and what it cost. That helps you spot companies that repair first and sell second.', 'Search the reviews for “second opinion”. You’ll see who saved people from a replacement.'),
      i('angi', 'Several quotes for a replacement', 'A new furnace or heat pump is worth three quotes. Angi collects them from one request and has cost guides to compare them with.', 'Expect calls from more than one company soon after you send the form.'),
      i('thumbtack', 'Tune-ups and small jobs', 'It works well for maintenance visits, thermostat swaps and duct cleaning, where prices are easy to show upfront. Pros don’t get your number until you write to them.', 'Say the brand, age and type of your system in the first message. The quotes will be closer.'),
      i('bbb', 'A check before you sign', 'New systems cost thousands and often come with financing. Look at past complaints and how the company solved them.', 'Search the exact company name on the contract, not the name on the van.'),
      i('nextdoor', 'Neighbors with the same system', 'Homes in one neighborhood were often built together, so your neighbors may have replaced the same AC last year.', 'Ask what they paid and what size unit they got. It’s a good reality check.'),
    ],
    stepsTitle: 'Before you hire an HVAC company',
    steps: [['Repair or replace?', 'If the quote is for a new system and yours is under 10 years old, get a second opinion.'], ['Ask for a load calculation', 'A system sized by guesswork costs more to run and wears out sooner.'], ['Check license and insurance', 'Most states or cities license HVAC work. The lookup is free.'], ['Compare the whole quote', 'Same efficiency rating, same warranty, same ductwork. Then compare price.']],
    faq: [
      ['What is the best site to find an HVAC contractor?', 'For a ranked list with no ads, use HomePros10. For the most reviews, use Google Maps. For a new system, ACCA’s finder is the best place to find contractors who follow installation standards.'],
      ['What does NATE-certified mean?', 'The technician passed exams from North American Technician Excellence, a nonprofit that tests HVAC skills. It’s for technicians, not companies, so ask who will come to your home.'],
      ['Can HVAC companies pay to be listed first?', 'On some sites, yes. Google, Yelp and Angi sell ads. HomePros10 doesn’t sell positions: every company is scored with the same formula.'],
      ['How many quotes should I get for a new AC?', 'Three is a good number. Make sure each one lists the size, the efficiency rating, the warranty and what happens to the old unit.'],
      ['When is the best time to replace an HVAC system?', 'Spring and fall. Companies are less busy than in a heat wave or a cold snap, so you have more time to compare.'],
    ],
  },
  {
    slug: 'directories-to-list-your-hvac-business', who: 'biz', svc: 'hvac', published: D, checked: D,
    h1: '10 Directories to List Your HVAC Business', title: '10 Directories to List Your HVAC Business (Free and Paid)',
    desc: 'The 10 best HVAC directories for contractors: free listings, trade directories like ACCA and NATE, and paid lead sites, with sign-up links.',
    short: 'Set up Google Business Profile and HomePros10 first, both free. If 25% of your techs are NATE-certified, NATE’s contractor finder is free too. Add ACCA for system replacements.',
    intro: 'HVAC has something most trades don’t: directories run by certification bodies and manufacturers. Homeowners who search there are often planning a full replacement. Use those alongside the big general sites.',
    items: [
      i('homepros10', 'Ranking by reviews, not by budget', 'Add your heating and cooling company with a Google Maps link and get a free page. City Top 10s come from one public formula based on Google rating and review count. Nobody can buy a position, so your service record does the work.', 'Specialists get a small edge. If HVAC is your main trade, make it your main Google category.'),
      i('google', 'Emergency AC and heating calls', 'Free, and the first thing people see on their phone. Set “HVAC contractor” or “Air conditioning contractor” as your main category and keep your hours right, including after-hours service.', 'Update your photos and services before summer and before winter, when searches jump.'),
      i('nate', 'A free listing you earn', 'NATE’s Consumer Contractor Connection (C3) puts you in its contractor finder and lets you use its logo. In 2024 NATE said it is free for any contractor with at least 25% of techs certified.', 'Pay for one more exam if you’re just under the line. The listing itself costs nothing.'),
      i('acca', 'Homeowners planning a new system', 'ACCA members show up in its contractor locator, and homeowners can filter for companies that issue Quality Installation certificates.', 'If you issue QI certificates, make sure you appear in that filter. It’s an easy way to stand out.'),
      i('trane', 'Selling a brand people know', 'Independent Trane dealers appear in its dealer locator with badges such as Trane Comfort Specialist and NATE Certified. Trane says Comfort Specialists have a Google rating of 4.6 or higher.', 'Carry another brand? Ask your distributor about its dealer finder. Most major brands have one.'),
      i('yelp', 'Repair searches in cities', 'The free page covers details, photos, reviews and messages. Homeowners use Yelp to compare repair companies more than for full installs.', 'Reply to messages quickly. A slow answer in a heat wave is a lost job.'),
      i('angi', 'Replacement leads', 'A free profile gets you started, and paid leads bring volume. Prices vary by job and area, and a lead often goes to several contractors.', 'Buy install leads and tune-up leads separately, so you can see which one pays.'),
      i('thumbtack', 'Tune-ups in slow months', 'No membership fee. Choose job types, set a weekly budget and pay for leads as they come. Maintenance visits in spring and fall can turn into replacements later.', 'Turn the budget down in peak season, when your phone rings anyway.'),
      i('bbb', 'Big-ticket trust', 'People check BBB before signing for a system that costs thousands. The profile is free. Accreditation is paid and needs a B rating or better.', 'Put your license number and financing partners on the profile.'),
      i('nextdoor', 'Whole neighborhoods at once', 'Houses built in the same year need new systems in the same years. A free Business Page collects recommendations from the streets you already work on.', 'Post when you finish an install nearby. Say what you did, not just your phone number.'),
    ],
    stepsTitle: 'What to do first',
    steps: [['Google first', 'Main category, service area, hours and 20 real photos.'], ['Then the free listings', 'HomePros10, NATE if you qualify, Yelp, BBB and Nextdoor.'], ['Then one trade directory', 'ACCA if you sell systems, or your main brand’s dealer finder.'], ['Ask for a review on every visit', 'Tune-ups count. They’re your easiest five stars.'], ['Paid leads last', 'Start small, before the season, and measure booked jobs.']],
    faq: [
      ['Where can HVAC contractors get listed for free?', 'Google Business Profile, HomePros10, Yelp, BBB, Nextdoor and Bing Places are free. NATE’s contractor finder is free if enough of your technicians are certified.'],
      ['How do I get into HomePros10’s Top 10 HVAC list?', 'You can’t buy or request it. The list is worked out from Google rating and review count for your city. You need at least 10 Google reviews, and more good reviews move you up.'],
      ['Is ACCA membership worth it for a small HVAC company?', 'It makes most sense if you install systems, because the directory and QI certificates help you stand out on quality. If you mostly do repairs, put Google reviews first.'],
      ['Do HVAC directories help SEO?', 'Yes, as support. They confirm your name, area and phone number, and send some visitors directly. Your own site and Google reviews still matter more.'],
      ['Can I list a home-based HVAC business?', 'Yes. On Google, hide your address and set a service area. Most other directories let you do the same.'],
    ],
  },
  // ───────────────────────── Roofers
  {
    slug: 'best-directories-to-find-a-roofer', who: 'home', svc: 'roofers', published: D, checked: D,
    h1: '10 Best Directories to Find a Roofer', title: '10 Best Directories to Find a Roofer',
    desc: 'How to find a roofer you can trust: 10 roofing directories compared, with GAF, Owens Corning and NRCA finders for certified roofing contractors.',
    short: 'Use HomePros10 or Google Maps for a shortlist, then check the roofer on GAF or Owens Corning for certification and warranty, and on BBB for complaints.',
    intro: 'A roof is one of the biggest repairs you’ll pay for, and after a storm the door-knockers come fast. These roofing directories help you find someone local, certified and well reviewed before you sign anything.',
    items: [
      i('homepros10', 'A shortlist nobody paid for', 'You get the 10 best-rated roofers in your city, ordered by a public formula: Google rating, weighted by review count. There are no sponsored spots. After a storm that matters, because anyone can buy an ad, including companies from out of town.', 'It covers a growing set of cities and doesn’t check licenses. Each list links to your state’s own lookup.'),
      i('gaf', 'Longer shingle warranties', 'GAF calls itself North America’s largest roofing manufacturer. Its finder shows certified roofers near you with Google ratings. Certified roofers must be insured, and licensed where the state requires it, and they can offer longer GAF warranties.', 'The “Verify my contractor” tab lets you check a roofer who says they’re GAF-certified.'),
      i('owens-corning', 'Filtering by what you need', 'The Owens Corning network finder lets you filter for financing, Spanish-speaking crews and contractor level, and sort by rating or distance. Only its Platinum and Preferred contractors can offer its extended warranties.', 'Certification is tied to a shingle brand. Ask for a quote with a second brand too.'),
      i('google', 'Recent local reviews', 'Check that the roofer has reviews from your area going back years, with photos of finished roofs. A brand-new profile right after a hailstorm deserves a closer look.', 'Open the address in Street View. A real local office is a good sign.'),
      i('nrca', 'Professional association members', 'The National Roofing Contractors Association has a ZIP code search for member companies. It also has plain guides on roof types and how to choose a contractor.', 'Useful for flat roofs and larger homes, where you want a company with more technical depth.'),
      i('bbb', 'Complaint history', 'Roofing disputes are often about deposits, delays and leaks after the job. BBB shows them, and shows whether the company fixed the problem.', 'Check how long the business has been open. Your warranty is only as good as the company behind it.'),
      i('angi', 'Three quotes from one form', 'Describe the roof once and get answers from several roofers. The cost guides help you see if a quote is far off.', 'Companies may call quickly. Choose who you want and tell the others you’re done.'),
      i('houzz', 'How the finished roof will look', 'If you’re choosing between metal, tile or designer shingles, photos of finished homes help more than a sample board.', 'Save photos you like and show them to every roofer who quotes.'),
      i('yelp', 'How they handle problems', 'Look for reviews about cleanup, nails in the yard and call-backs for leaks. Those tell you how the crew treats people after they’re paid.', 'Read the three-star reviews. They’re often the most honest.'),
      i('nextdoor', 'Who did the roof down the street', 'Roofs on one street often get replaced after the same storm. Ask who your neighbors used and whether the insurance claim went smoothly.', 'Ask if you can look at the roof from the sidewalk. Most people are happy to help.'),
    ],
    stepsTitle: 'Before you sign a roofing contract',
    steps: [['Never sign on the doorstep', 'Take the card, look the company up here, and decide the next day.'], ['Ask for proof of insurance', 'Liability and workers’ compensation, sent by the insurer if possible.'], ['Get the details in writing', 'Shingle brand, underlayment, flashing, cleanup, start date and both warranties.'], ['Keep the deposit small', 'Pay the balance after the work is finished and you’ve looked at it.']],
    faq: [
      ['What is the best website to find a roofer?', 'HomePros10 gives you a ranked list of 10 with no ads. GAF and Owens Corning are best for certified roofers with longer warranties. Use BBB to check complaints before you sign.'],
      ['Are GAF-certified roofers better?', 'Certification means the roofer met GAF’s rules on insurance and licensing and can offer its longer warranties. It’s a good sign, not a guarantee. Check reviews from local homeowners too.'],
      ['How do I avoid storm chasers?', 'Choose a company with years of local reviews and a real local address. Don’t sign at the door, don’t pay in full upfront, and be careful with anyone who offers to cover your insurance deductible, which is illegal in many states.'],
      ['Can roofers pay to be listed higher?', 'On Google, Yelp, Angi and Houzz they can buy ads or better placement. On HomePros10 they can’t. The order comes only from the formula.'],
      ['How many roofing quotes should I get?', 'Three. Give each roofer the same details, so you compare the same roof and not just the lowest number.'],
    ],
  },
  {
    slug: 'directories-to-list-your-roofing-business', who: 'biz', svc: 'roofers', published: D, checked: D,
    h1: '10 Directories to List Your Roofing Business', title: '10 Directories to List Your Roofing Business (Free and Paid)',
    desc: 'The 10 best roofing directories for contractors: free listings, GAF and Owens Corning certification, NRCA, and lead sites, with sign-up links.',
    short: 'Start free with Google Business Profile, HomePros10, BBB, Yelp and Nextdoor. Then apply for GAF certification or the Owens Corning network, which put you in front of people ready to replace a roof.',
    intro: 'Homeowners check a roofer in several places before they sign. The more of them agree that you’re local, insured and well reviewed, the easier the sale. These are the roofing directories that count, and what each one asks of you.',
    items: [
      i('homepros10', 'Local roofers with real reviews', 'Paste your Google Maps link and your roofing company gets a free page with your rating, photos and phone number. City Top 10s use one public formula based on Google rating and review count. There are no paid spots, so out-of-town companies can’t buy their way past you.', 'Add your best roof photos to Google. Your page here uses them.'),
      i('google', 'Being found after a storm', 'Free, and where most roof searches begin. Use “Roofing contractor” as your main category and add photos of finished roofs with each job.', 'Ask for the review the day the job is done, while the new roof is still exciting.'),
      i('gaf', 'Selling stronger warranties', 'GAF-certified roofers appear in its finder with their Google rating and phone number, and the top level can also get quote requests. You need a state license where required, $1 million in liability insurance and workers’ compensation cover.', 'The higher levels (Certified Plus and Master Elite) unlock longer warranties, which are easier to sell than a discount.'),
      i('owens-corning', 'A second manufacturer network', 'The entry level, Contractor Rewards, is for any roofer. Preferred and Platinum Preferred are by invitation, and those are the levels homeowners can filter by in the finder.', 'Talk to your area sales manager early. Buying volume and reviews both help your case.'),
      i('bbb', 'Closing cautious customers', 'Roofing gets a lot of BBB lookups because the jobs are expensive. The profile is free. Accreditation is paid and needs a B rating or better and no open complaints.', 'Put the link in your quote email. It answers the question before they ask.'),
      i('nrca', 'Commercial and high-end work', 'Members of the National Roofing Contractors Association are in its ZIP code search. Membership also brings technical, legal and safety help.', 'Check the dues page first. It makes most sense for growing companies and flat-roof work.'),
      i('angi', 'Filling the schedule', 'The profile is free and leads are paid. Prices change with the job and the area, and several roofers may get the same one.', 'Call within five minutes, and book the inspection on that first call.'),
      i('houzz', 'Metal, tile and designer roofs', 'A free profile lets you show projects to people planning a renovation. Good photos matter more here than anywhere else on this list.', 'Post before-and-after pairs shot from the same spot.'),
      i('yelp', 'Repair calls', 'Claim the free page, add your services and answer every review. Yelp visitors often need a leak fixed soon, which can lead to a full replacement later.', 'Make “roof repair” easy to spot. Many roofers only list replacements.'),
      i('nextdoor', 'The street you’re already on', 'One new roof gets noticed. A free Business Page lets that customer recommend you to everyone nearby.', 'Leave a door hanger on the nearest ten homes with your Nextdoor or HomePros10 page on it.'),
    ],
    stepsTitle: 'What to do first',
    steps: [['Google Business Profile', 'Category, service area, license number in the description and 20 roof photos.'], ['The free listings', 'HomePros10, BBB, Yelp and Nextdoor, all with the same name and phone.'], ['One manufacturer program', 'Pick the shingle brand you install most.'], ['A review from every roof', 'Text the link before the crew leaves.'], ['Paid leads as a top-up', 'Never as your only source of work.']],
    faq: [
      ['Where can I list my roofing company for free?', 'Google Business Profile, HomePros10, BBB, Yelp, Nextdoor, Houzz and Bing Places are free. GAF’s finder is open to certified roofers.'],
      ['How do I become GAF-certified?', 'Apply on GAF’s website. You need a state license where one is required, $1 million in liability insurance and workers’ compensation insurance. GAF also looks at your experience, credit and BBB standing.'],
      ['How do roofers get to the top on HomePros10?', 'With more good Google reviews. The formula weighs your rating by how many reviews you have, and it’s the same for everyone. You can try it with your own numbers on our “How we rank” page.'],
      ['Are roofing lead sites worth it?', 'They can be, if you answer fast and track the cost per signed contract. Shared leads mean you compete from the first minute, so build free listings and reviews first.'],
      ['Which roofing directories help with SEO?', 'The ones people really use: Google, BBB, Yelp, your manufacturer’s finder and city lists like HomePros10. Skip sites that sell hundreds of links at once.'],
    ],
  },
];

export const postHref = (p: { slug: string }) => `/blog/${p.slug}/`;
export const postsChanged = () => POSTS.map((p) => p.checked).sort().pop()!;
