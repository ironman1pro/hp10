// A finished page with its own content taken out, so another page can be put in. Plain text work only: also runs on Cloudflare.
const H = '<!--hp:head-->', M = '<!--hp:main-->', C = '%hp:ctx%';
/** dist/pro/<any>/index.html -> the frame (scripts/write-redirects.ts saves it as /frame.txt with every build). */
export function frameOf(html: string): string {
  const cut = (s: string, from: string, to: string, put: string) => { const i = s.indexOf(from), j = s.indexOf(to, i + from.length); if (i < 0 || j < 0) throw new Error(`The page layout changed: "${from}" … "${to}" not found (src/lib/frame.ts)`); return s.slice(0, i) + put + s.slice(j); };
  let s = cut(html, '<title>', '<!--/hp-->', H);
  s = cut(s, 'data-ctx="', '"', `data-ctx="${C}`);
  const end = s.lastIndexOf('</main>'), start = s.indexOf('<main id="app">');
  if (start < 0 || end < start) throw new Error('The page layout changed: <main id="app"> not found (src/lib/frame.ts)');
  return s.slice(0, start) + '<main id="app">' + M + s.slice(end);
}
export const fillFrame = (frame: string, p: { head: string; ctx: string; main: string }) => frame.replace(H, () => p.head).replace(C, () => p.ctx).replace(M, () => p.main);
