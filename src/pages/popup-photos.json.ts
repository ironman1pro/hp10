// The service popup's photos, several per service, so its tiles can fade like the homepage's. Loaded only when the popup opens (src/client/finder.ts).
import type { APIRoute } from 'astro';
import { popupAll } from '../lib/render';

export const GET: APIRoute = () => new Response(JSON.stringify(popupAll()), { headers: { 'Content-Type': 'application/json' } });
