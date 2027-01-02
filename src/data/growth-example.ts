// The made-up business on the Growth example page (/for-business/example/). Nothing here is a real company.
// Only what we can find ourselves for a real one: its website, its Google profile, and general knowledge of the trade and the city.
// So no prices, license numbers or guarantees: those would need a back and forth with every owner.
export const name = 'Sample Plumbing Co.', phone = '(512) 555-0142';
// Service, photo (public/images/pros/), what it is, what's included, when you need it
export const services: [string, string, string, string[], string][] = [
  ['Leak repair', 'plumber-soldering-copper-pipe', 'Finding and fixing leaks in walls, ceilings, under sinks and under the concrete slab.', ['Electronic leak detection, so walls are opened only where needed', 'Repair or reroute of the damaged pipe', 'Pressure test before the plumber leaves'], 'a water bill that jumps, a warm spot on the floor, or the sound of water when every tap is off.'],
  ['Drain and sewer cleaning', 'plumber-clearing-drain-with-snake', 'Clearing kitchen, bathroom and main sewer lines.', ['Drain snake or high-pressure water jet, depending on the clog', 'Camera check when a clog keeps coming back', 'A copy of the video for you to keep'], 'slow drains in more than one room, gurgling toilets, or a sewer smell in the yard.'],
  ['Water heaters', 'plumber-installing-water-heater', 'Repair and replacement of tank and tankless water heaters, gas or electric.', ['Help choosing the right size for your home', 'Removal of the old water heater', 'City permit and inspection when required'], 'water that runs out too fast, rusty hot water, or a puddle under the tank.'],
  ['Repiping', 'plumber-fixing-pipes-under-kitchen-sink', 'Replacing old galvanized, leaking copper or brittle plastic pipes, in one room or the whole home.', ['Written plan showing which walls will be opened', 'Water back on every night while the work goes on', 'Drywall patched and ready to paint'], 'low pressure, brown water, or several leaks in the same year.'],
  ['Fixtures and installs', 'plumber-replacing-bathroom-faucet', 'Installing faucets, toilets, showers, garbage disposals and water softeners.', ['Works with fixtures you buy or ones they supply', 'Old fixture taken away', 'New shut-off valves if the old ones are stuck'], 'a dripping faucet, a running toilet, or a kitchen or bathroom remodel.'],
];
export const visit: [string, string][] = [['You call or book online', 'You describe the problem and pick a time that works for you.'], ['You get a text on the way', 'So you know when the plumber will arrive.'], ['The plumber finds the cause', 'You see the problem yourself, on camera if it’s inside a pipe.'], ['You approve the estimate', 'It’s free and in writing, and nothing starts until you say yes.'], ['The work is done and tested', 'The plumber cleans up and shows you what was fixed.']];
export const local: [string, string][] = [
  ['Slab leaks', 'Much of Austin sits on clay soil that swells and shrinks with the weather. That movement can crack pipes under the slab, so an unexplained high bill is worth checking quickly.'],
  ['Hard water', 'Minerals in the local water build up inside water heaters and shower heads. Flushing the tank once a year helps it last longer.'],
  ['Old galvanized pipes', 'Many central Austin homes built before the 1960s still have them. They rust from the inside, which lowers the pressure and turns the water brown.'],
  ['Frozen pipes', 'Most Texas homes aren’t built for long freezes. Covering outdoor taps and dripping indoor faucets on very cold nights helps prevent a burst pipe.'],
];
export const heater: [string, string, string][] = [['Age', 'Under 8 years', '10 years or more'], ['Problem', 'No hot water, pilot light, thermostat', 'The tank itself leaks or rusts'], ['What to expect', 'Usually fixed the same day', 'Half a day for a tank, 1 day for tankless']];
export const facts: [string, string][] = [['In business since', '2011'], ['Hours', 'Open 24 hours'], ['Emergency visits', 'Yes, day and night'], ['Estimates', 'Free, in writing'], ['Works in', 'Houses, condos and rentals'], ['Water heaters', 'Tank and tankless'], ['Payment', 'Cards, cash and checks'], ['Languages', 'English and Spanish']];
export const areas: [string, string][] = [['Austin', 'All neighborhoods, usually the same day'], ['Round Rock', 'Same day or next day'], ['Cedar Park and Leander', 'Same day or next day'], ['Pflugerville', 'Same day or next day'], ['Georgetown', 'Next day, emergencies the same day']];
export const faq: [string, [string, string][]][] = [
  ['Booking a visit', [
    ['Is Sample Plumbing Co. open on weekends?', 'Yes. It is open 24 hours a day, every day, including weekends and holidays.'],
    ['Does Sample Plumbing Co. give free estimates?', 'Yes. Estimates are free and in writing, and no work starts until you agree.'],
    ['Does someone need to be home?', 'An adult should be there at the start and at the end, to show the problem and see that it’s fixed.'],
  ]],
  ['Emergencies', [
    ['How fast can a plumber come?', 'Most calls in Austin are answered the same day. For a burst pipe or a sewer backup, a plumber is sent right away, day or night.'],
    ['What should I do while I wait for the plumber?', 'Turn off the main water valve, usually in a box near the street or where the pipe enters the house. Then open a faucet to empty the pipes, and keep away from outlets near the water.'],
  ]],
  ['Repairs', [
    ['Why does my drain keep clogging?', 'A clog that comes back usually means grease, roots or a damaged pipe further down the line. A camera check shows the cause, so it gets fixed once.'],
    ['How do I know if I have a slab leak?', 'Common signs are a warm spot on the floor, a high water bill and the sound of running water. Turn everything off and look at the water meter: if it still moves, there is a leak somewhere.'],
    ['Do you work on older homes?', 'Yes. Replacing galvanized pipes in older Austin homes is one of the most common jobs.'],
    ['Can you install a faucet or toilet I already bought?', 'Yes. Check that it fits your sink or floor drain first, or send a photo before the visit.'],
  ]],
  ['Before you hire', [
    ['How do I check a plumber’s license in Texas?', 'Look it up by name or number on the website of the Texas State Board of Plumbing Examiners. It’s free.'],
    ['What jobs does it not take?', 'It doesn’t do septic tanks, swimming pools or large commercial buildings.'],
  ]],
];
export const emergency: [string, string][] = [['Turn off the water', 'The main valve is usually in a box near the street, or where the pipe enters the house.'], ['Turn off the water heater', 'Set gas heaters to “pilot”, or switch off the breaker for electric ones.'], ['Empty the pipes', 'Open the lowest faucet in the house so the water left in the pipes drains out.'], ['Keep away from outlets', 'If water is near outlets or the electrical panel, leave the room and say so when you call.']];
export const care: [string, string][] = [['Spring', 'Flush the water heater and check outdoor taps for leaks.'], ['Summer', 'Watch the water bill. Dry soil moves, and that is when slab leaks often start.'], ['Fall', 'Clean out drains before the holidays and replace worn washing machine hoses.'], ['Winter', 'Cover outdoor taps, and drip indoor faucets on freezing nights.']];
export const choose: string[] = ['Ask for the license number and look it up.', 'Get the estimate in writing before work starts.', 'Ask what the guarantee covers, and for how long.', 'Ask to see the problem, in person or on camera.', 'Read recent reviews, not only the star rating.'];
export const about: string[] = ['The company has been family-run since 2011. It works mostly in homes, from small repairs to replacing all the pipes in an older house. The same plumber stays on the job from the first visit to the last test.', 'Every plumber on the team is licensed or works next to someone who is. The vans carry common parts, so many repairs are finished in one visit.'];
export const short = `${name} is a licensed plumber in Austin, Texas, open 24 hours a day. It repairs leaks, clears drains and replaces water heaters in Austin and nearby cities, and gives free written estimates.`;
export const schema = JSON.stringify({ '@context': 'https://schema.org', '@graph': [
  { '@type': 'Plumber', name, telephone: phone, foundingDate: '2011', openingHours: 'Mo-Su 00:00-23:59', knowsLanguage: ['English', 'Spanish'], paymentAccepted: 'Cards, cash, checks', areaServed: areas.map((a) => a[0]),
    makesOffer: services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s[0], description: s[2] } })) },
  { '@type': 'FAQPage', mainEntity: faq[0][1].slice(0, 2).map((f) => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) },
] }, null, 2);
export const why: [string, string, string][] = [
  ['star', 'A short answer first', 'AI tools look for a clear sentence they can repeat. Yours is at the top.'],
  ['chat', 'Questions customers really ask', 'The FAQs match what people in your area type into AI tools.'],
  ['pin', 'Local details', 'What is special about homes in your area, which general websites leave out.'],
  ['globe', 'Schema built in', 'Code that tells AI tools exactly who you are and what you do.'],
];
