// app.use(require('./exit.cjs')); Serve /exit.js from your static directory.
module.exports = function(req, res, next) {
  if (req.path !== '/exit') return next();
  const dest = req.query.destination === 'other' ? 'https://www.wikipedia.org/' : 'https://weather.com/';
  res.set({"X-Quick-Exit": "1", "Clear-Site-Data": "\"cache\", \"cookies\", \"storage\"", "Cache-Control": "no-store", "Content-Type": "text/html; charset=utf-8", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'"});
  res.set('Refresh', '1;url=' + dest);
  res.status(200).send("<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"referrer\" content=\"no-referrer\"><meta name=\"robots\" content=\"noindex\"><title>Weather</title><script src=\"/exit.js\" defer></script></head><body><main><h1>Weather</h1><p>Loading the forecast.</p><a href=\"DEST\" rel=\"noreferrer\">Check the weather</a></main></body></html>".replace('DEST', dest));
};
