// Keep these fixed HTTPS destinations in sync with the browser configuration.
// Respond with a neutral page first so window.close runs after Clear-Site-Data.
// Refresh is a server-provided no-JS backup; exit.js redirects immediately with JS.
const NEW = 'https://weather.com/';
const OLD = 'https://www.wikipedia.org/';
function exitResponse(request) {
  const dest = new URL(request.url).searchParams.get('destination') === 'other' ? OLD : NEW;
  const headers = {"X-Quick-Exit": "1", "Clear-Site-Data": "\"cache\", \"cookies\", \"storage\"", "Cache-Control": "no-store", "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'"};
  headers.Refresh = '1;url=' + dest;
  return new Response("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"referrer\" content=\"no-referrer\"><meta name=\"robots\" content=\"noindex\"><title>Weather</title><script src=\"/exit.js\" defer></script></head><body><main><h1>Weather</h1><p>Loading the forecast.</p><a href=\"DEST\" rel=\"noreferrer\">Check the weather</a></main></body></html>".replace('DEST', dest), {status:200, headers});
}

export default {async fetch(request, env) {
  if (new URL(request.url).pathname === '/exit') return exitResponse(request);
  const response = await env.ASSETS.fetch(request);
  const headers = new Headers(response.headers);
  headers.set('Content-Security-Policy', "default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  headers.set('Referrer-Policy','no-referrer');
  if (new URL(request.url).pathname.startsWith('/lab')) { headers.set('Cache-Control','no-store'); headers.set('X-Robots-Tag','noindex'); }
  headers.set('X-Content-Type-Options','nosniff');
  return new Response(response.body,{status:response.status,headers});
}};
