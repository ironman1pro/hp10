import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import { POSTS, DIRS, postHref } from '../src/data/posts';
import { sitemapFiles } from '../src/lib/sitemaps';
import { SITE_URL } from '../src/config';

test('every post: 10 different directories, HomePros10 first, screenshots exist, own text', () => {
  const texts = new Set<string>();
  for (const p of POSTS) {
    assert.equal(p.items.length, 10, p.slug);
    assert.equal(p.items[0].id, 'homepros10', p.slug);
    assert.equal(new Set(p.items.map((x) => x.id)).size, 10, p.slug);
    assert.ok(p.desc.length <= 160, `${p.slug}: description ${p.desc.length}`);
    for (const x of p.items) {
      assert.ok(DIRS[x.id], x.id);
      for (const w of [600, 1200]) assert.ok(fs.existsSync(`public/images/directories/${x.id}-${w}.webp`), x.id);
      assert.ok(!texts.has(x.text), `repeated text: ${p.slug} ${x.id}`); texts.add(x.text);
    }
  }
  assert.equal(new Set(POSTS.map((p) => p.slug)).size, POSTS.length);
});
test('posts are in the sitemap', () => {
  const locs = sitemapFiles().main.map((e) => e.loc);
  for (const p of POSTS) assert.ok(locs.includes(SITE_URL + postHref(p)));
  assert.ok(locs.includes(SITE_URL + '/blog/'));
});
