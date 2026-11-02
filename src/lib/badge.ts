// "Top 10" badge as an SVG: business owners put it on their website, linking back to their list.
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function badgeSvg(o: { title: string; place: string; year: string | number; theme: 'dark' | 'light' }) {
  const dark = o.theme === 'dark';
  const bg = dark ? '#14212B' : '#FFFFFF', fg = dark ? '#FFFFFF' : '#14212B', mut = dark ? '#B9C6CC' : '#56646C';
  const ten = dark ? '#FFC400' : '#B07F00', edge = dark ? '#14212B' : '#D8DDD9';
  const long = o.title.length > 19;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="100" viewBox="0 0 280 100" role="img" aria-label="Top 10 ${esc(o.title)} in ${esc(o.place)}, ${o.year}, HomePros10">
<rect x="0.5" y="0.5" width="279" height="99" rx="16" fill="${bg}" stroke="${edge}"/>
<rect x="14" y="14" width="72" height="72" rx="14" fill="#FFC400"/>
<path d="M14 72 L86 72 L86 72 Q86 86 72 86 L28 86 Q14 86 14 72 Z" fill="#E5A200" opacity=".35"/>
<text x="50" y="38" text-anchor="middle" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="12" letter-spacing="2" fill="#14212B">TOP</text>
<text x="50" y="73" text-anchor="middle" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="36" fill="#14212B">10</text>
<text x="100" y="31" font-family="Arial,Helvetica,sans-serif" font-size="12" letter-spacing="1" fill="#FFC400">★★★★★</text>
<text x="100" y="54" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="17" fill="${fg}"${long ? ' textLength="166" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(o.title)}</text>
<text x="100" y="72" font-family="Arial,Helvetica,sans-serif" font-size="12.5" fill="${mut}">${esc(o.place)} · ${o.year}</text>
<text x="100" y="89" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="11" fill="${fg}">HomePros<tspan fill="${ten}">10</tspan></text>
</svg>`;
}
