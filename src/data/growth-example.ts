// The made-up business on the Premium listing example page (/for-business/example/). Nothing here is a real company or person.
// The rule for real Premium listing pages too: every sentence must be about THIS business. If it could stay the same on another plumber's page, it goes.
// Google can treat many near-identical pages as spam, and that would hurt the whole site. A business with little to say gets a shorter page, never filler.
// Only what we can find ourselves: its website, its Google profile, its reviews and photos, and the owner's note. Never guess how it works inside:
// who answers the phone (a person, a call center, AI), how soon they come, who does the job, prices. If it isn't written online or in the note, leave it out.
export const name = 'Sample Plumbing Co.', phone = '(512) 555-0142';
// Keywords: the words people really search (slab leak repair, drain cleaning, water heater repair, whole-house repiping...), checked against how local plumbers name
// their own service pages. They go in headings, in link text and in **bold**, each bold once per section and only where the sentence reads well without it.
// In texts below: **bold** and [link text](address). Links to other sites: only official sources that help the reader.
export const short = `${name} is a family-run plumber in Austin, Texas, best known for slab leak repair without breaking the floor. Master plumber Dana Reyes started it in 2011. It is open 24 hours a day and serves customers in English and Spanish.`;
export const lead = `**${name}** is a family-run **plumber in Austin, Texas**, best known for **slab leak repair** without breaking the floor. Master plumber Dana Reyes started it in 2011.`;
export const facts: [string, string, string][] = [['clock', 'Open 24 hours', 'Every day'], ['shield', 'Master plumber', 'Dana Reyes, owner'], ['history', 'Since 2011', 'Family-run'], ['chat', 'English and Spanish', 'By phone']];
// From the "About" page of its website
export const story: string[] = [
  'Dana Reyes learned plumbing from her father, who worked on new homes in Pflugerville in the 1990s. She started her own **plumbing company** in 2011 and has run it with her brother Marco since 2014.',
  'Older houses became its specialty. Its website has a page just for homes built before 1970, with photos of the **cast iron drains** and **galvanized pipes** it has replaced.',
  'Dana is a **licensed master plumber**. Anyone can check a license with the [Texas plumber license search](https://tsbpe.texas.gov/).',
];
// How it fixes a slab leak, from its website. Drawn on the page (Graphics in example/index.astro)
export const slab: [string, string][] = [['Find the leak', 'Sound equipment finds the spot under the concrete.'], ['Run a new line', 'The water line goes through the wall or attic instead.'], ['Keep the floor', 'No broken tile. Customers mention this more than anything else.']];
// Short name for the house drawing, heading, photo, texts, what it includes, what reviews mention. Same order as the numbers on the house.
export const services: { id: string; tag: string; title: string; photo: string; text: string[]; list: string[]; says: string }[] = [
  { id: 'slab-leak-repair', tag: 'Slab leaks', title: 'Slab leak repair and leak detection', photo: 'leaking-pipe',
    text: [`**Slab leak repair** is the service ${name} puts first on its website. It starts with **leak detection**, using sound equipment to find the spot under the floor.`, 'Not sure if you have a leak? The EPA explains [how to check for water leaks at home](https://www.epa.gov/watersense/fix-leak-week).'],
    list: ['Slab leak detection', 'Water line rerouting', 'Homes on concrete slabs'], says: 'floors left in one piece, mostly in Round Rock.' },
  { id: 'drain-cleaning', tag: 'Drains and sewer', title: 'Drain cleaning and sewer line repair', photo: 'sink-drain',
    text: ['The company starts with a **sewer camera inspection**, so customers see the problem on a screen. Then it does the **drain cleaning** or **sewer line repair**.', 'Its photos show a lot of [drain cleaning in Austin](/tx/austin/plumbers/drain-cleaning/), mostly in older houses where tree roots had grown into the pipe.'],
    list: ['Sewer camera inspection', 'Cast iron drain repair', 'Tree roots in sewer lines'], says: 'being shown the camera video.' },
  { id: 'water-heater-repair', tag: 'Water heaters', title: 'Water heater repair and replacement', photo: 'running-faucet',
    text: [`${name} does **water heater repair** and replacement for gas, electric and **tankless water heaters**. Heaters in the attic have a page of their own on its website.`, 'No hot water at night? Reviewers describe late calls, and its Google profile lists it as open all day and night, like other [24-hour plumbers in Austin](/tx/austin/plumbers/24-hour/).'],
    list: ['Gas and electric water heaters', 'Tankless water heater installation', 'Attic water heaters'], says: 'hot water back after a late call.' },
  { id: 'repiping', tag: 'Old pipes', title: 'Whole-house repiping', photo: 'pipes-on-brick-wall',
    text: ['Its website shows before and after photos of **whole-house repiping** in Travis Heights bungalows, including **galvanized pipe replacement**.', 'Owners who needed a [plumber in Hyde Park](/tx/austin/hyde-park/plumbers/) write that their plaster walls were kept.'],
    list: ['Galvanized pipe replacement', 'Copper pipe replacement', 'Older and historic homes'], says: 'plaster walls that were kept.' },
];
export const reviews: [string, string][] = [['They explain it', 'Many reviewers say Dana or Marco showed them the problem on camera first.'], ['They come at night', 'Several reviews describe **burst pipes** after midnight, and Marco is named often.'], ['They leave it clean', 'Shoe covers and a swept floor come up again and again.'], ['They care about old houses', 'Owners in Hyde Park mention saved plaster and matched tile.']];
// Jobs customers describe in their reviews: what it was, place, what the review says, photo
export const jobs: [string, string, string, string][] = [
  ['Whole-house repipe in a 1948 bungalow', 'Hyde Park', 'The water was brown. Every **galvanized pipe** was replaced, and the plaster in the front room was saved.', 'old-house-bathroom'],
  ['Slab leak under a hallway floor', 'Round Rock', 'A warm spot on the floor was a **hot water leak** under the slab. The customer writes that no tile was touched.', 'brick-house'],
  ['Crushed sewer line behind a laundry room', 'Cedar Park', 'The room flooded twice. The camera showed a crushed **drain line** outside, and Marco explained both ways to fix it.', 'pipe-wrench'],
];
export const alts: Record<string, string> = { 'plumber-at-work': 'Plumber connecting a drain pipe under a sink', 'leaking-pipe': 'Water leaking from an old brass pipe', 'sink-drain': 'Plumber tightening a sink drain by hand', 'running-faucet': 'Water running from a kitchen faucet', 'pipes-on-brick-wall': 'New pipes and valves on a brick wall', 'old-house-bathroom': 'White bathroom in an older house', 'brick-house': 'Brick house with a green lawn', 'pipe-wrench': 'Red pipe pliers on a work cloth' };
// From its Google profile and the contact page of its website
export const reach: [string, string][] = [['Hours', 'Open 24 hours, every day'], ['Languages', 'English and Spanish'], ['Estimates', 'Free, by phone or on its website'], ['Based in', 'Pflugerville, Texas']];
// Place, latitude, longitude (for the map), what we found about its work there
export const areas: [string, number, number, string][] = [
  ['Austin', 30.267, -97.743, 'Hyde Park, [Travis Heights](/tx/austin/travis-heights/) and Crestview. Mostly **repiping** and old drains.'],
  ['Pflugerville', 30.439, -97.62, 'Where the company started and is still based.'],
  ['Round Rock', 30.508, -97.679, 'Most reviews from here are about **slab leaks**.'],
  ['Cedar Park', 30.505, -97.82, 'Attic **water heaters** come up most.'],
  ['Leander', 30.579, -97.853, 'Attic water heaters here too.'],
  ['Georgetown', 30.633, -97.678, 'Listed as a service area on its website.'],
];
export const faq: [string, string][] = [
  [`Is ${name} a 24-hour plumber?`, 'Yes. Its Google profile says it is open 24 hours, and several reviews describe help after midnight.'],
  [`Does ${name} repair slab leaks without breaking the floor?`, 'Usually, yes. Its website explains that it runs a new water line through the wall or attic.'],
  ['Do they do drain cleaning and sewer line repair?', 'Yes. They check the line with a camera first. Cast iron drain repair is listed on the website too, with photos from older Austin homes.'],
  ['Do they install tankless water heaters?', 'Yes. The company repairs and replaces gas, electric and tankless water heaters.'],
  [`Is ${name} a licensed plumber?`, 'Yes. Owner Dana Reyes is a licensed master plumber. You can check any license on the website of the Texas State Board of Plumbing Examiners.'],
  [`Who owns ${name}?`, 'Dana Reyes. She started it in Pflugerville in 2011, and her brother Marco joined in 2014.'],
  ['Do they speak Spanish?', 'Yes. The website says customers can get help in English or Spanish.'],
  ['Which cities do they serve?', 'Austin, Pflugerville, Round Rock, Cedar Park, Leander and Georgetown.'],
  ['Are plumbing estimates free?', 'Yes, its website offers free estimates.'],
];
// Links to our own pages at the end. Only pages that exist and fit the business.
export const related: [string, string][] = [['Best plumbers in Austin', '/tx/austin/plumbers/'], ['24-hour plumbers in Austin', '/tx/austin/plumbers/24-hour/'], ['Drain cleaning in Austin', '/tx/austin/plumbers/drain-cleaning/'], ['Plumbers in Hyde Park', '/tx/austin/hyde-park/plumbers/'], ['Home pros in Austin', '/tx/austin/']];
export const schema = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'Plumber', name, description: short, telephone: phone, foundingDate: '2011', founder: { '@type': 'Person', name: 'Dana Reyes', jobTitle: 'Master plumber' }, openingHours: 'Mo-Su 00:00-23:59', knowsLanguage: ['English', 'Spanish'], areaServed: areas.map((a) => a[0]),
    makesOffer: services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.title, description: s.list.join(', ') } })) },
  { '@type': 'FAQPage', mainEntity: faq.slice(0, 4).map((f) => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) },
] }, null, 2);
export const why: [string, string, string][] = [
  ['pin', 'Only about your business', 'Written from your website, Google profile, reviews and photos. We never guess: what we can’t find, we leave out.'],
  ['star', 'A short answer first', 'AI tools look for a clear sentence they can repeat. Yours is at the top.'],
  ['chat', 'Questions about you', 'FAQs that answer what customers ask before they call you.'],
  ['globe', 'Schema built in', 'Code that tells AI tools exactly who you are and what you do.'],
];
