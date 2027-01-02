// Two saves at the same time: neither may erase what the other changed (scripts/save-data.sh, scripts/merge-data.mjs)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

test('a clash keeps a fix saved in the meantime, and this run’s own additions', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'save-')), env = { ...process.env, GITHUB_REF_NAME: 'live', GITHUB_OUTPUT: '', CARRY: 'data/added.json data/overrides.json data/new.json' };
  const git = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, stdio: 'pipe' }).toString();
  const at = (w: string, f: string) => path.join(dir, w, f), put = (w: string, f: string, x: unknown) => fs.writeFileSync(at(w, f), JSON.stringify(x, null, 1) + '\n');
  const get = (w: string, f: string) => JSON.parse(fs.readFileSync(at(w, f), 'utf8'));
  git(dir, 'init', '-q', '--bare', '-b', 'live', 'hub.git');
  const clone = (w: string) => { git(dir, 'clone', '-q', 'hub.git', w); git(at(w, ''), 'config', 'user.email', 'a@example.com'); git(at(w, ''), 'config', 'user.name', 'a'); };
  clone('hand'); git(at('hand', ''), 'checkout', '-q', '-B', 'live');
  for (const d of ['data', 'scripts']) fs.mkdirSync(at('hand', d));
  for (const f of ['save-data.sh', 'merge-data.mjs']) fs.copyFileSync('scripts/' + f, at('hand', 'scripts/' + f));
  put('hand', 'data/added.json', [{ id: 'a', home: 'Phenix City', area: 1 }, { id: 'gone' }]); put('hand', 'data/overrides.json', { a: { hours: 'x' }, b: { hours: 'y' } });
  git(at('hand', ''), 'add', '-A'); git(at('hand', ''), 'commit', '-qm', 'start'); git(at('hand', ''), 'push', '-q', 'origin', 'live');
  clone('job');
  // A fix by hand is saved while the job runs
  put('hand', 'data/added.json', [{ id: 'a', home: 'Columbus', area: 1 }, { id: 'gone' }]); put('hand', 'data/overrides.json', { a: { hours: 'x', phone: '1' }, b: { hours: 'z' } });
  git(at('hand', ''), 'commit', '-qam', 'fix'); git(at('hand', ''), 'push', '-q', 'origin', 'live');
  put('job', 'data/added.json', [{ id: 'a', home: 'Phenix City', area: 2 }, { id: 'n', home: 'New London' }]); put('job', 'data/overrides.json', { a: { hours: 'x', category: 'c' }, b: { hours: 'y' } }); put('job', 'data/new.json', { k: 1 });
  execFileSync('bash', ['scripts/save-data.sh', 'Job', 'true'], { cwd: at('job', ''), env, stdio: 'pipe' });
  git(at('hand', ''), 'pull', '-q', 'origin', 'live');
  assert.deepEqual(get('hand', 'data/added.json'), [{ id: 'a', home: 'Columbus', area: 2 }, { id: 'n', home: 'New London' }]);
  assert.deepEqual(get('hand', 'data/overrides.json'), { a: { hours: 'x', phone: '1', category: 'c' }, b: { hours: 'z' } });
  assert.deepEqual(get('hand', 'data/new.json'), { k: 1 });
  fs.rmSync(dir, { recursive: true, force: true });
});
