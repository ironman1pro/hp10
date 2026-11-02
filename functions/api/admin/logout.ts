import { clearCookie } from '../../../functions-lib/auth';
export const onRequest = () => new Response(null, { status: 303, headers: { Location: '/admin/', 'Set-Cookie': clearCookie, 'Cache-Control': 'no-store' } });
