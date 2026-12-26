// Badges on other people's websites: every address we hand out must exist, and an added business's badge follows its rank.
import test from 'node:test'; import assert from 'node:assert/strict';
import { model } from '../src/lib/model';
import { badgeOf, badgeKey, ownBadge } from '../src/lib/featured';
import { getStaticPaths, GET } from '../src/pages/badges/[...key]';
import { GET as list } from '../src/pages/badges/businesses.json.ts';

const paths = getStaticPaths(), made = new Set(paths.map((p) => p.params.key));
test('every badge we hand out exists, once', async () => {
  assert.equal(made.size, paths.length); const rows = (await (await (list as any)()).json()) as any[]; assert.equal(rows.length, model().pros.length);
  for (const r of rows) for (const look of ['dark', 'light', 'seal']) assert.ok(made.has(`${r[3]}/${look}.svg`), r[3]); });
test('an added business has its own badge, saying what it is today', async () => {
  const added = model().pros.filter(ownBadge); assert.ok(added.length);
  for (const b of added) { assert.equal(badgeKey(b), `my/${b.slug}`); const p = paths.find((x) => x.params.key === `my/${b.slug}/dark.svg`)!; assert.equal(p.props.kind, badgeOf(b)!.rank ? 'top' : 'featured'); assert.match(await (await (GET as any)({ props: p.props })).text(), /<svg/); } });
test('well under the 20,000 files Cloudflare allows', () => assert.ok(paths.length + model().pros.length + model().live.length < 17000));
test('a featured business that reaches a Top 10 gets the gold badge at the same address', () => {
  const m = model(), b = m.pros.find((x) => ownBadge(x) && !m.ranksBy.has(x.id))!, key = `my/${b.slug}/dark.svg`; const kind = () => getStaticPaths().find((p) => p.params.key === key)!.props.kind;
  assert.equal(kind(), 'featured'); m.ranksBy.set(b.id, [{ list: m.live[0], rank: 3 }]); assert.equal(kind(), 'top'); m.ranksBy.delete(b.id); assert.equal(kind(), 'featured'); });
