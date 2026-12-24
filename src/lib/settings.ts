// data/settings.json: what the owner sets in the admin. Read by the jobs and the build (the admin itself reads it from GitHub).
import fs from 'node:fs';
import { perWeekOf, type Settings } from './city-pace';
export const citiesPerWeek = () => { try { return perWeekOf(JSON.parse(fs.readFileSync('data/settings.json', 'utf8')) as Settings); } catch { return 1; } };
