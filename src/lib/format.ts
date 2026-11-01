export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const fmt = (n: number) => n.toLocaleString('en-US');
export const andList = (a: string[]) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
export function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ymd = (d: string) => d.split('-').map(Number);
/** "2026-11-01" -> "Nov 2026" */
export const monthYear = (d: string) => { const [y, m] = ymd(d); return MON[m - 1] + ' ' + y; };
/** "2026-11-01" -> "Nov 1, 2026" */
export const longDate = (d: string) => { const [y, m, dd] = ymd(d); return MON[m - 1] + ' ' + dd + ', ' + y; };
export const telHref = (p: string) => 'tel:+1' + p.replace(/\D/g, '');
