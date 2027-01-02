// The made-up business on the Premium listing example page (/for-business/example/). Nothing here is a real company or person.
// The rule for real Premium listing pages too: every sentence must be about THIS business. If it could stay the same on another plumber's page, it goes.
// Google can treat many near-identical pages as spam, and that would hurt the whole site. A business with little to say gets a shorter page, never filler.
// Only what we can find ourselves: its website, its Google profile, its reviews and photos, and the owner's note. Never guess how it works inside:
// who answers the phone (a person, a call center, AI), how soon they come, who does the job, prices. If it isn't written online or in the note, leave it out.
export const name = 'Sample Plumbing Co.', phone = '(512) 555-0142';
export const short = `${name} is a family-run plumber in Austin, Texas, best known for fixing slab leaks without breaking the floor. Master plumber Dana Reyes started it in 2011. It is open 24 hours a day and serves customers in English and Spanish.`;
export const facts: [string, string][] = [['Owner', 'Dana Reyes, master plumber'], ['Started', '2011, in Pflugerville'], ['Hours', 'Open 24 hours'], ['Languages', 'English and Spanish']];
// From the "About" page of its website
export const story: string[] = [
  'Dana Reyes learned plumbing from her father, who worked on new homes in Pflugerville in the 1990s. She started her own company in 2011 and has run it with her brother Marco since 2014.',
  'Older houses became the company’s specialty. Its website shows years of work in Hyde Park and Travis Heights, where many homes still have their first pipes.',
];
export const known: [string, string][] = [
  ['Slab leaks without breaking the floor', 'Instead of opening the floor, the company runs a new water line through the wall or attic. Customers bring this up in their reviews more than anything else.'],
  ['Older homes', 'Its website has a page just for houses built before 1970, with photos of cast iron drains and galvanized pipes it has replaced.'],
  ['Clear explanations', 'Reviewers often say they were shown the problem on camera before any work was suggested.'],
];
// Photos: public/images/example/, real ones from Unsplash (free license, no AI images). A real Premium listing uses the business's own photos.
// Service, photo, what its website says, details from the website, what reviews mention
export const services: [string, string, string, string[], string][] = [
  ['Slab and hidden leaks', 'leaking-pipe', 'This is the service Sample Plumbing Co. puts first on its website. It finds the leak with sound equipment and reroutes the line.', ['Leak detection', 'New line through the wall or attic', 'Work on homes with concrete slabs'], 'floors left in one piece, mostly in Round Rock.'],
  ['Drains and sewer lines', 'sink-drain', 'The company checks drains with a camera and repairs cast iron. Its photos show several jobs in older Austin houses.', ['Camera inspection', 'Cast iron drain repair', 'Tree roots in sewer lines'], 'being shown the camera video.'],
  ['Water heaters', 'running-faucet', 'Repair and replacement, including heaters installed in the attic, which its website covers on a page of its own.', ['Gas and electric', 'Tankless', 'Attic water heaters'], 'hot water back after a late call.'],
  ['Whole-home repipes', 'pipes-on-brick-wall', 'For houses with old galvanized or copper pipes. The website shows before and after photos from Travis Heights bungalows.', ['Galvanized pipe replacement', 'Copper pipe replacement', 'Older and historic homes'], 'plaster walls that were kept.'],
];
export const reviews: [string, string][] = [['They explain it', 'Many reviewers say Dana or Marco showed them the problem on camera first.'], ['They come at night', 'Several reviews describe burst pipes after midnight, and Marco is named often.'], ['They leave it clean', 'Shoe covers and a swept floor come up again and again.'], ['They care about old houses', 'Owners in Hyde Park mention saved plaster and matched tile.']];
// Jobs customers describe in their reviews: what it was, place, what the review says, photo
export const jobs: [string, string, string, string][] = [
  ['Brown water in a 1948 bungalow', 'Review from Hyde Park', 'The owner had every galvanized pipe replaced and was happy that the plaster in the front room was saved.', 'old-house-bathroom'],
  ['A warm spot on the hallway floor', 'Review from Round Rock', 'It was a hot water leak under the slab. The customer writes that no tile was touched.', 'brick-house'],
  ['A laundry room that flooded twice', 'Review from Cedar Park', 'The camera showed a crushed drain outside. The customer says Marco explained both ways to fix it.', 'pipe-wrench'],
];
export const alts: Record<string, string> = { 'plumber-at-work': 'Plumber connecting a drain pipe under a sink', 'leaking-pipe': 'Water leaking from an old brass pipe', 'sink-drain': 'Plumber tightening a sink drain by hand', 'running-faucet': 'Water running from a kitchen faucet', 'pipes-on-brick-wall': 'New pipes and valves on a brick wall', 'old-house-bathroom': 'White bathroom in an older house', 'brick-house': 'Brick house with a green lawn', 'pipe-wrench': 'Red pipe pliers on a work cloth' };
// From its Google profile and the contact page of its website
export const reach: [string, string][] = [['Phone', phone], ['Hours', 'Open 24 hours, every day'], ['Languages', 'English and Spanish'], ['Estimates', 'Free. Ask by phone or with the form on its website.'], ['Based in', 'Pflugerville, Texas']];
export const areas: [string, string][] = [['Central Austin', 'Hyde Park, Travis Heights and Crestview. Reviews here are mostly about repipes and old drains.'], ['Pflugerville', 'Where the company started and is still based.'], ['Round Rock', 'Most reviews from here are about slab leaks.'], ['Cedar Park and Leander', 'Attic water heaters come up most.'], ['Georgetown', 'Listed as a service area on its website.']];
export const faq: [string, [string, string][]][] = [
  ['The company', [
    [`Who owns ${name}?`, 'Master plumber Dana Reyes. She started it in Pflugerville in 2011, and her brother Marco joined in 2014.'],
    [`Is ${name} open at night?`, 'Yes. Its Google profile says it is open 24 hours, and several reviews describe help after midnight.'],
    ['Do they speak Spanish?', 'Yes. The website says customers can get help in English or Spanish.'],
  ]],
  ['The work', [
    [`Does ${name} break the floor to fix a slab leak?`, 'Usually not. Its website explains that it runs a new line through the wall or attic.'],
    ['Do they work on cast iron drains?', 'Yes. Cast iron repair is listed on its website, with photos from older Austin homes.'],
    ['Do they fix tankless water heaters?', 'Yes. The company repairs and replaces gas, electric and tankless heaters.'],
  ]],
  ['Before you call', [
    [`Where does ${name} work?`, 'Austin, Pflugerville, Round Rock, Cedar Park, Leander and Georgetown.'],
    ['Are estimates free?', 'Yes, its website offers free estimates.'],
  ]],
];
// Links to our own pages: the first time each phrase shows up in a section, plus a short list at the end. Only pages that exist and fit the business.
export const links: [string, string][] = [['Hyde Park', '/tx/austin/hyde-park/plumbers/'], ['Travis Heights', '/tx/austin/travis-heights/'], ['checks drains with a camera', '/tx/austin/plumbers/drain-cleaning/'], ['open 24 hours', '/tx/austin/plumbers/24-hour/']];
export const related: [string, string][] = [['Plumbers in Austin', '/tx/austin/plumbers/'], ['Drain cleaning in Austin', '/tx/austin/plumbers/drain-cleaning/'], ['24-hour plumbers in Austin', '/tx/austin/plumbers/24-hour/'], ['Plumbers near Hyde Park', '/tx/austin/hyde-park/plumbers/'], ['All home pros in Austin', '/tx/austin/']];
export const schema = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'Plumber', name, description: short, telephone: phone, foundingDate: '2011', founder: { '@type': 'Person', name: 'Dana Reyes', jobTitle: 'Master plumber' }, openingHours: 'Mo-Su 00:00-23:59', knowsLanguage: ['English', 'Spanish'], areaServed: areas.map((a) => a[0]),
    makesOffer: services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s[0], description: s[3].join(', ') } })) },
  { '@type': 'FAQPage', mainEntity: faq[1][1].map((f) => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) },
] }, null, 2);
export const why: [string, string, string][] = [
  ['pin', 'Only about your business', 'Written from your website, Google profile, reviews and photos. We never guess: what we can’t find, we leave out.'],
  ['star', 'A short answer first', 'AI tools look for a clear sentence they can repeat. Yours is at the top.'],
  ['chat', 'Questions about you', 'FAQs that answer what customers ask before they call you.'],
  ['globe', 'Schema built in', 'Code that tells AI tools exactly who you are and what you do.'],
];
