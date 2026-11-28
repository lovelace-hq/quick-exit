# Quick Exit

Quick Exit gives sensitive websites a visible way to leave quickly, without a framework, CDN or tracking. One self-hosted script adds an accessible Exit link and double-Escape shortcut, covers the page with a neutral weather screen, attempts local cleanup, then routes away. It is a best-effort interface feature, not a promise that a visit can be hidden from someone with access to a device or network.

[Try the demo](https://quick-exit-demo.pages.dev) · [MIT licence](LICENSE)

## Install in 30 seconds

Copy quick-exit.js, exit.js and exit.html to your public directory. Map /exit to exit.html using a server recipe below. Include the tiny script synchronously near the start of your head, before stylesheets and page content.

~~~html
<script src="/quick-exit.js"></script>
~~~

For an exit that exists before the script loads and also works without JavaScript, add a visible link. The script enhances it instead of adding another button. Style this existing link yourself.

~~~html
<a data-quick-exit href="/exit" rel="noreferrer">Exit</a>
<script src="/quick-exit.js"></script>
~~~

**Verified exit routes (v1.2.0).** After load, the script probes your same-origin exit path once (idle, HEAD, redirect manual, cache no-store, credentials omitted, 4s timeout, GET fallback on 405/501). It trusts the route only on a redirect (3xx or opaque redirect) or an `X-Quick-Exit: 1` header on a 200, and rejects an empty or unreadable-to-empty Clear-Site-Data. Browsers may hide Clear-Site-Data from scripts, so it is checked only where readable; the marker header is the real signal. Until verified, and if the probe 404s, errors or times out, the button href and the old tab go straight to the destination. A click never waits for the probe, and the routing decision is fixed at the moment of exit. Add `X-Quick-Exit: 1` to your /exit response (all adapters here do). Limitation: HEAD hits the same route as a real exit, so a host that sends Clear-Site-Data on every request to /exit sends it on the probe too; test on your host.

**A script cannot inject anything when JavaScript is disabled. Use the real link for the no-JS failsafe.** Point it at the destination (for example https://weather.com/) unless you have deployed /exit. Put the real link early in the body. The synchronous head script arms Escape and the neutral overlay before the body renders, then injects a link as soon as the body exists and enhances any host link parsed later. A MutationObserver runs during parsing, with DOMContentLoaded as a fallback.

Use async as the non-blocking alternative when necessary. Prefer data attributes with async; any separate configuration script must execute first. Its protection starts only after the script downloads and executes, so synchronous loading is preferred.

~~~html
<head>
  <script src="/quick-exit.js" async></script>
</head>
~~~

quick-exit.min.js is the equivalent minified build. There are no runtime dependencies, API calls, analytics or external resources. Exit triggers navigation to the configured third-party destinations, which make their own requests.

## Configuration

Set script attributes, or assign window.QuickExit in a separate same-origin JS file loaded before this script. Attributes take precedence. Changing the object after loading does not reconfigure the handler.

~~~html
<script src="/quick-exit.js"
  data-label="Exit"
  data-position="bottom-right"
  data-new-tab-url="https://weather.com/"
  data-old-tab-url="https://www.wikipedia.org/"
  data-exit-path="/exit"
  data-background="#172b24"
  data-color="#ffffff"
  data-escape="true"></script>
~~~

~~~js
// /quick-exit-config.js, loaded first
window.QuickExit = {
  newTabUrl: 'https://weather.com/',
  oldTabUrl: 'https://www.wikipedia.org/',
  exitPath: '/exit',
  label: 'Exit',
  position: 'top-right',
  colours: {background: '#172b24', color: '#ffffff'},
  escape: true
};
~~~

| JavaScript property | Script attribute | Default / meaning |
| --- | --- | --- |
| newTabUrl | data-new-tab-url | https://weather.com/, new tab, or current tab if blocked |
| oldTabUrl | data-old-tab-url | https://www.wikipedia.org/, old tab when popup opens |
| exitPath | data-exit-path | /exit, same-origin cleanup endpoint |
| label | data-label | Exit, injected text and default accessible label |
| position | data-position | top-right; also top-left, bottom-right, bottom-left |
| colours.background / background | data-background | #172b24, injected link background |
| colours.color / color | data-color | #ffffff, injected link text and border |
| escape | data-escape | true; false or string "false" disables double Escape |
| initialCover | data-initial-cover | true; false disables the initial all-white viewport cover |
| initialCoverDelay | data-initial-cover-delay | 0; extra milliseconds after load, clamped to 0–5000 |

Custom destination URLs must use HTTPS without embedded credentials. The cleanup path must be same-origin and have a different pathname from the current page. Invalid values fall back to defaults.

**Mirror custom destinations in your server adapter, exit.js, and the no-JS link/meta refresh in exit.html.** Browser config alone changes the new tab but cannot change a fixed server redirect. The server deliberately accepts only the enum destination=other, not arbitrary redirect URLs. Renaming /exit also requires updating plain links, routes and header rules. Recipes assume a root deployment.

Existing matching anchors retain text, ID and host styles. A single anchor without a class or ID receives default fixed styling. Custom controls can call window.QuickExit.go(), but keep the real link as the primary control.

## Behaviour

The handler synchronously covers the page, changes its title and swaps favicons before any popup, cleanup or navigation. Independent operations have separate error guards.

It opens about:blank during the user gesture, removes the opener and sends that tab to weather. If a popup handle is returned, the old tab goes through /exit?destination=other to Wikipedia. If opening fails, the current tab goes through /exit to weather. A browser that returns a usable handle but later blocks navigation can behave differently.

Client cleanup starts without delaying navigation. The handler replaces the current history entry, pushes four neutral entries, attempts Navigation API replacement if available, and uses ordinary location replacement. A 300ms hard fallback retries the cleanup route. Back/forward restoration is guarded while the handler can still run.

The server route returns Clear-Site-Data and no-store headers, then loads exit.js. That script attempts window.close() and immediately redirects. Normal tabs usually cannot be closed by scripts, so redirection is expected. A one-second HTTP Refresh handles the server adapters' no-JS path.

These adapters deliberately return a neutral **200 redirect interstitial rather than 302**, so the close attempt can run after the clearing response. The static fallback uses a no-JS meta refresh to weather. Without JS it does not choose the split destination from the query.

## Server recipes

Copy exit.js to the public root. Do not load quick-exit.js on the exit page.

| Host | Installation |
| --- | --- |
| Cloudflare Pages Functions | Copy adapters/cloudflare-pages/functions/exit.js to functions/exit.js. Merge the supplied _headers into public output for static fallback. Functions set their own headers; _headers does not apply to them. |
| Cloudflare Pages static | Publish exit.html, exit.js and the supplied _headers. Pages resolves /exit to the HTML file. |
| Cloudflare Workers | Use adapters/cloudflare-workers/worker.js with a static asset binding named ASSETS. |
| Netlify | Copy adapters/netlify/netlify/functions/exit.mjs to netlify/functions/. Copy _headers to publish output. Uses the current Request/Response Functions API and declares the /exit route. |
| Vercel | Copy adapters/vercel/api/exit.js to api/exit.js and merge the supplied vercel.json rewrite. Uses Vercel's Node request/response API. |
| nginx | Merge the map and location in adapters/nginx/quick-exit.conf into your HTTPS configuration. The server wrapper is illustrative, not a full virtual host. |
| Apache | Merge adapters/apache/.htaccess and copy exit.html and exit.js. Requires mod_headers, mod_rewrite and appropriate AllowOverride. No-JS goes to weather. |
| Express | Mount adapters/express/exit.cjs before route catch-alls with app.use(require('./exit.cjs')). Serve exit.js separately. |
| Static without header control | Copy exit.html and exit.js. If clean URLs are unavailable, use data-exit-path="/exit.html" and href="/exit.html". No server clearing or no-store guarantee; only best-effort client cleanup remains. |

The exit response must include the following headers.

~~~http
Clear-Site-Data: "cache", "cookies", "storage"
Cache-Control: no-store
~~~

Use HTTPS. Clear-Site-Data is generally ignored in insecure contexts, apart from trustworthy loopback development origins. Do not cache the exit response in your application, CDN or proxy. An existing service worker can intercept /exit before it reaches the network; exclude sensitive pages and the exit route from worker caches.

Review domain boundaries. Clearing cookies can affect the registered domain and subdomains, not just this application, and can sign users out of sibling sites.

## What it can and cannot erase

| Item | Best-effort behaviour / limit |
| --- | --- |
| Current page | Immediately covered; neutral title and favicon. Previously captured thumbnails or screenshots are not erased. |
| localStorage and sessionStorage | Cleared for this origin, not other origins. |
| IndexedDB | Enumerated databases scheduled for deletion where databases() exists. Other open connections can block deletion. |
| Cache Storage and service workers | Async deletion and unregister requests plus server header support. Intercepting workers, other tabs and interrupted requests can prevent completion. |
| JS-visible cookies | Visible names expired across current path ancestors and candidate parent domains. Other paths, cookie attributes and partitioning limit this. |
| HttpOnly cookies and HTTP cache | Depend on server Clear-Site-Data and browser support. JS cannot clear these itself. |
| Recent session entries | Current entry replaced and four neutral entries added. Earlier browsing history is not erased. Back can feel unusual. |
| Server account data | Not deleted. Clearing cookies is not server-side session revocation. |
| Downloads, bookmarks, screenshots, saved passwords and sync data | Not removed. |
| History UI, other tabs, extensions, device monitoring and network/DNS/router/ISP logs | Not erased or controlled. |
| Destination sites | Not controlled by this project. Availability, content and privacy practices can change. Choose suitable destinations for your audience. |

There is no page-level API that reliably deletes browsing history or guarantees an unobservable visit. Do not describe this button as providing either.

## Initial white cover (v1.1.0)

Enabled by default. A plain white, text-free surface covers the whole viewport, including the Exit button, from synchronous head execution until the next timer task after window load. There is no intentional post-load delay by default (the shortest successful phone experiment, lab 3 case 1). The cover is removed without animation. Case 6 used an additional 1000 ms and also worked on the test phone; case 7 was inconsistent, and the blur experiment was rejected. A 10-second safety timer releases the initial cover if a resource stalls; browser scheduling can extend timers.

Why cover a page on arrival? Firefox Android can preserve a thumbnail captured at load completion. Updating the page just before opening a new tab can be too late. This is a best-effort mitigation, based on successful lab case 1 on the test phone in both Firefox Android (blank preview) and Chrome Android (neutral grey skeleton preview), not a guarantee that thumbnails or browsing traces are erased. Native capture is asynchronous; the library cannot observe its completion. Sources and the compositor-detach race are linked in [the round-two research](docs/android-thumbnail-round2.md).

The cover intercepts neither pointer events nor keyboard events. Exit links remain in their normal positions and can be clicked or keyboard-activated immediately, even while visually covered, and double Escape remains armed. Nothing is made inert, hidden from assistive technology, or removed from tab order. This deliberately trades a momentarily invisible control for a completely white snapshot. Hosts with unusually high stacking contexts, top-layer dialogs or fullscreen content need their own integration testing.

Opt out with data-initial-cover="false" on the script, or initialCover: false in window.QuickExit. Set data-initial-cover-delay="1000" (or initialCoverDelay: 1000) for a longer post-load hold; the value is milliseconds, clamped to 0–5000. The opt-out leaves the original one-tap exit and plain server link intact.

Use the recommended synchronous head script before any page content. Async or late loading cannot protect a snapshot already taken before the script ran. A blocked script or disabled JavaScript shows the normal site and retains the plain Exit link, with no initial cover. This cover does not rerun on blur, visibility changes or restored back/forward-cache pages.

## Browser support

Optional APIs are feature-detected and independently guarded. The plain link works anywhere normal HTTPS links work.

| Browser family | Routing / cleanup | Clear-Site-Data | Validation |
| --- | --- | --- | --- |
| Current Chromium / Chrome / Edge | Supported, subject to popup and storage settings | Core directives on secure origins | Real Chromium browser build 1248 with Playwright 1.64.1, including no-JS and HttpOnly cleanup |
| Current Firefox | Expected; optional APIs vary | Core directives supported in current releases; cache behaviour has varied by release | Playwright Firefox desktop and Android-sized touch viewport; lab case 1 also passed Firefox Android on the test phone |
| Current Safari / iOS WebKit | Expected; tab handling and async work can vary | Modern Safari has support; directives and versions vary | Not run in this repository's validation |
| Older or restricted browsers | Plain-link fallback; partial or absent cleanup | May be ignored | Not exhaustively tested |

Navigation API is optional. Script closing is browser-controlled. Test mobile tab UX, popup restrictions and assistive technology on the devices your audience uses.

Reference checked 28 November 2026, [MDN Clear-Site-Data](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Clear-Site-Data). Support does not guarantee every storage bucket is deleted before leaving.

## Accessibility and CSP

The injected anchor has visible text, keyboard activation, a descriptive accessible label, minimum 44px dimensions, high-contrast defaults and safe-area-aware fixed placement. Preserve visible focus, check 200% zoom and mobile layouts, avoid obstructing important controls, and maintain contrast when changing colours.

Two Escape presses within 700ms trigger exit; held-key repeats are ignored. Escape is not prevented, so the first press can also dismiss a dialog. Disable the shortcut if it conflicts with your application. The sequence is described in accessible text, not misrepresented as a standard ARIA key chord. The neutral cover is a status region. There is no animation or audio.

No eval, inline script blocks, inline event handlers or injected style elements are needed. Styles are assigned with individual CSSOM properties. Tests exercise style-src-attr 'none' in Chromium. Merge this example with your site's actual requirements.

~~~http
Content-Security-Policy: default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'
~~~

The data: image allowance permits the neutral favicon. Configure with data attributes or an allowed separate script. A nonce-only policy needs a matching nonce on both this script and the exit page's script. If your policy restricts navigation, permit the cleanup route and both destinations. Self-host the script.

## Build and test

Node.js 22+ is recommended. Development dependencies are only for building and tests.

~~~sh
npm install
npx playwright install chromium
npm run build
npm test
~~~

The build regenerates the minified file and demo copies. Tests use a real local server and Chromium; loopback is a trustworthy origin. External destinations are intercepted with neutral test documents, so the suite tests routing and cleanup rather than third-party uptime.

Tests also stream incomplete HTML to verify synchronous and async head loading, Escape/overlay before body exists, injection before DOMContentLoaded, and later host-anchor enhancement without duplicate controls or handlers. Tests cover popup allowed/blocked, JS disabled, cover/title/favicon order, double Escape/repeats, configuration/URL validation, existing links, strict CSP, independent client cleanup of storage/IndexedDB/caches/service workers/cookies, real server clearing of HttpOnly cookies, throwing APIs, server redirect whitelist, fallback markup and minified parity.

The Cloudflare handler runs in tests with its actual HTTP headers. Other host snippets are integration examples, not claims of deployment on eight platforms. Verify headers and no-JS routing on your actual host.

The demo includes the real no-JS anchor and deploys demo/ as a Cloudflare Pages advanced-mode Worker. It makes no third-party requests until Exit.

## Never set the disguise title statically

The script applies its neutral title (Weather) only at click time. Do not put it in your own HTML `<title>`, `og:title` or `twitter:title`. Link previews (Discord, Slack, search) read the raw HTML and would show the disguise instead of your real page name. Give every page a proper static title and description.

## Neutral paint before switching tabs

Exit immediately hides all body content and covers the document with a plain white loading surface, with a neutral title and favicon. It then gives the browser two animation frames before opening the new tab, capped by a 50ms timer if frames stall. The existing 300ms hard-navigation fallback starts after that. Timer scheduling is browser-controlled, so this is not an exact deadline or a guarantee that an operating-system tab thumbnail is refreshed. Firefox desktop and a Firefox Android-sized touch viewport are tested alongside Chromium; viewport emulation does not test the real Android tab switcher.

Browser tests require Playwright Chromium and Firefox. Run npm test after installing both. FIREFOX_EXECUTABLE may point to a separate Playwright Firefox binary. Paint tests enable ordinary popup blocking and check that trusted clicks can still open the new tab, including when animation frames stall.
