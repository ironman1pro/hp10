// The time of the newest change in this build (its commit, in seconds). functions/new/[slug].ts uses it to know whether a new
// business page is part of the live site yet.
import type { APIRoute } from 'astro';
import { execSync } from 'node:child_process';
export const GET: APIRoute = () => {
  let t = 0;
  try { t = Number(execSync('git log -1 --format=%ct', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()); } catch { /* no git: use the clock, minus the longest wait between a change and its build */ }
  return new Response(String(t || Math.floor(Date.now() / 1000) - 1800) + '\n', { headers: { 'Content-Type': 'text/plain' } });
};
