const {test,before,after}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {chromium}=require('playwright');
let server,browser,base,worker;
const streams = new Map();
const html='<!doctype html><meta charset="utf-8"><title>Sample</title><script src="/quick-exit.js" defer></script><main>Private sample</main>';
before(async()=>{
worker=(await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('demo/_worker.js')).toString('base64'))).default;
server=http.createServer(async(req,res)=>{
const url=new URL(req.url,'http://localhost');
if(url.pathname.startsWith('/stream-')){
 res.setHeader('Content-Type','text/html');
 res.write('<!doctype html><html><head><title>Stream</title><script src="/quick-exit.js"'+(url.pathname.endsWith('async')?' async':'')+'></script>');
 streams.set(url.pathname,res);return;
}
if(url.pathname==='/exit'){
const response=await worker.fetch(new Request('https://localhost'+req.url),{});
if(!url.searchParams.has('clientOnly'))response.headers.forEach((v,k)=>res.setHeader(k,v));
else {res.setHeader('Content-Type','text/html');res.setHeader('Refresh',response.headers.get('Refresh'));}
res.writeHead(200);return setTimeout(async()=>res.end(await response.text()),180);
}
res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; script-src-attr 'none'; style-src 'self'; style-src-attr 'none'; img-src 'self' data:; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'");
if(url.pathname==='/probe')return res.end('<!doctype html><title>Probe</title>');
if(url.pathname==='/sw.js'){res.setHeader('Content-Type','text/javascript');return res.end("self.addEventListener('install',()=>self.skipWaiting());");}
if(url.pathname==='/existing')return res.end(html.replace('<main>','<a data-quick-exit class="host-style" href="/exit">Go now</a><main>'));
if(url.pathname==='/config')return res.end(html.replace(' defer',' data-label="Leave" data-position="bottom-left" data-background="#112233" data-escape="false" defer'));
if(url.pathname==='/client')return res.end(html.replace(' defer',' data-exit-path="/exit?clientOnly=1" defer'));
if(url.pathname==='/min')return res.end(html.replace('/quick-exit.js','/quick-exit.min.js'));
if(url.pathname==='/')return res.end(html);
const file=path.join(process.cwd(),url.pathname);
if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file)){res.writeHead(404);return res.end();}
res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/plain');res.end(fs.readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch({headless:true,args:['--no-sandbox']});
});
after(async()=>{await browser?.close();await new Promise(r=>server.close(r));});
async function setup(options={}){const ctx=await browser.newContext(options);
await ctx.route(/^https:\/\/(weather\.com|www\.wikipedia\.org)\//,r=>r.fulfill({status:200,contentType:'text/html',body:'<title>Neutral destination</title>'}));
return {ctx,page:await ctx.newPage()};}
test('injected anchor is accessible under strict CSP',async()=>{
const {ctx,page}=await setup(),violations=[];await page.exposeFunction('violation',s=>violations.push(s));
await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.violation(e.violatedDirective)));
await page.goto(base);const a=page.locator('[data-quick-exit]');assert.equal(await a.textContent(),'Exit');await page.waitForFunction(()=>QuickExit.verified===true);assert.equal(await a.getAttribute('href'),'/exit');
assert.equal(await a.evaluate(e=>getComputedStyle(e).position),'fixed');await a.focus();assert.equal(await a.evaluate(e=>e===document.activeElement),true);
assert.equal(await a.evaluate(e=>e.getBoundingClientRect().height>=44),true);assert.deepEqual(violations,[]);await ctx.close();});
test('popup allowed routes new tab weather, old tab Wikipedia',async()=>{
const {ctx,page}=await setup();await page.goto(base);const pp=page.waitForEvent('popup');await page.locator('[data-quick-exit]').click();
const pop=await pp;await pop.waitForURL('https://weather.com/');await page.waitForURL('https://www.wikipedia.org/');assert.equal(await pop.evaluate(()=>window.opener),null);await ctx.close();});
test('popup blocked routes only old tab to weather',async()=>{
const {ctx,page}=await setup();await page.addInitScript(()=>window.open=()=>null);await page.goto(base);
await page.locator('[data-quick-exit]').click();await page.waitForFunction(()=>location.hostname==='weather.com');assert.equal(ctx.pages().length,1);await ctx.close();});
test('neutral cover title favicon applied synchronously before popup',async()=>{
const {ctx,page}=await setup();await page.addInitScript(()=>window.open=()=>{window.snapshot={title:document.title,cover:getComputedStyle(document.getElementById('qx-cover')).display,favicon:document.querySelector('link[rel~="icon"]').href};return null;});
await page.goto(base);const s=await page.evaluate(()=>{QuickExit.go();return {title:document.title,cover:getComputedStyle(document.getElementById('qx-cover')).display,favicon:document.querySelector('link[rel~="icon"]').href};});assert.equal(s.title,'Weather');assert.equal(s.cover,'block');assert.match(s.favicon,/^data:image\/svg/);await ctx.close();});
test('double Escape exits, repeated keydown does not count',async()=>{
const {ctx,page}=await setup();await page.addInitScript(()=>window.open=()=>null);await page.goto(base);await page.keyboard.press('Escape');assert.equal(page.url(),base+'/');
await page.evaluate(()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',repeat:true})));assert.equal(page.url(),base+'/');await page.keyboard.press('Escape');await page.waitForFunction(()=>location.hostname==='weather.com');await ctx.close();});
test('config styles label position and disables Escape',async()=>{
const {ctx,page}=await setup();await page.goto(base+'/config');const a=page.locator('[data-quick-exit]');assert.equal(await a.textContent(),'Leave');
assert.equal(await a.evaluate(e=>e.style.left!==''&&e.style.bottom!==''),true);await page.keyboard.press('Escape');await page.keyboard.press('Escape');assert.equal(page.url(),base+'/config');await ctx.close();});
test('existing anchor content and host styling retained',async()=>{
const {ctx,page}=await setup();await page.goto(base+'/existing');const a=page.locator('[data-quick-exit]');assert.equal(await a.count(),1);assert.equal(await a.textContent(),'Go now');assert.equal(await a.getAttribute('style'),null);await ctx.close();});
test('no JS plain anchor and server refresh work',async()=>{
const {ctx,page}=await setup({javaScriptEnabled:false});await page.goto(base+'/existing');await page.locator('[data-quick-exit]').click();await page.waitForFunction(()=>location.hostname==='weather.com');await ctx.close();});
test('client-only wipe removes local/session IDB caches SW and visible cookie',async()=>{
const {ctx,page}=await setup();await page.addInitScript(()=>window.open=()=>null);await page.goto(base+'/client');
await page.evaluate(async()=>{localStorage.setItem('secret','yes');sessionStorage.setItem('secret','yes');document.cookie='secret=yes; path=/';
await new Promise((resolve,reject)=>{const r=indexedDB.open('secret',1);r.onsuccess=()=>{r.result.close();resolve()};r.onerror=reject;});
const c=await caches.open('secret');await c.put('/sensitive',new Response('secret'));await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;});
await page.locator('[data-quick-exit]').click();await page.waitForFunction(()=>location.hostname==='weather.com');await page.goto(base+'/probe');
const result=await page.evaluate(async()=>({local:localStorage.length,session:sessionStorage.length,db:(await indexedDB.databases()).length,cache:(await caches.keys()).length,sw:(await navigator.serviceWorker.getRegistrations()).length,cookie:document.cookie}));
assert.deepEqual(result,{local:0,session:0,db:0,cache:0,sw:0,cookie:''});await ctx.close();});
test('server CSD removes HttpOnly cookies and returns no-store',async()=>{
const {ctx,page}=await setup();await page.addInitScript(()=>window.open=()=>null);await page.goto(base);await page.waitForFunction(()=>QuickExit.verified===true);await ctx.addCookies([{name:'httpOnlySecret',value:'yes',url:base,httpOnly:true}]);
const rp=page.waitForResponse(r=>new URL(r.url()).pathname==='/exit');await page.locator('[data-quick-exit]').click();const response=await rp;
const headers=await response.allHeaders();assert.equal(headers['clear-site-data'],'"cache", "cookies", "storage"');assert.equal(headers['cache-control'],'no-store');
await page.waitForFunction(()=>location.hostname==='weather.com');assert.equal((await ctx.cookies(base)).length,0);await ctx.close();});
test('throwing storage and popup APIs do not stop exit',async()=>{
const {ctx,page}=await setup();await page.addInitScript(()=>{window.open=()=>{throw Error('blocked')};
for(const key of ['localStorage','sessionStorage','indexedDB','caches'])Object.defineProperty(window,key,{get(){throw Error('blocked')}});});
await page.goto(base);await page.locator('[data-quick-exit]').click();await page.waitForFunction(()=>location.hostname==='weather.com');await ctx.close();});
test('server accepts fixed routing enum only',async()=>{
for(const suffix of ['?url=https://evil.invalid','?destination=https://evil.invalid','?destination=other']){
const r=await worker.fetch(new Request('https://test.invalid/exit'+suffix),{});assert.equal(r.headers.get('Refresh'),suffix==='?destination=other'?'1;url=https://www.wikipedia.org/':'1;url=https://weather.com/');}});
test('window config data precedence and unsafe URL validation',async()=>{
const {ctx,page}=await setup();await page.addInitScript(()=>window.QuickExit={label:'Away',newTabUrl:'javascript:alert(1)',oldTabUrl:'http://unsafe.invalid',exitPath:'https://evil.invalid',colours:{background:'#123456'}});
await page.goto(base+'/config');assert.equal(await page.locator('[data-quick-exit]').textContent(),'Leave');
assert.equal(await page.evaluate(()=>QuickExit.newTabUrl),'https://weather.com/');assert.equal(await page.evaluate(()=>QuickExit.oldTabUrl),'https://www.wikipedia.org/');assert.equal(await page.evaluate(()=>QuickExit.exitPath),'/exit');await ctx.close();});
test('minified build routes identically',async()=>{
const {ctx,page}=await setup();await page.addInitScript(()=>window.open=()=>null);await page.goto(base+'/min');await page.locator('[data-quick-exit]').click();await page.waitForFunction(()=>location.hostname==='weather.com');await ctx.close();});
test('static fallback keeps no-JS refresh and enum script',()=>{
assert.match(fs.readFileSync('exit.html','utf8'),/<noscript><meta http-equiv="refresh" content="0;url=https:\/\/weather.com\/"><\/noscript>/);assert.match(fs.readFileSync('exit.js','utf8'),/destination.*other/);});

for (const mode of ['sync','async']) {
 test(mode+' head loading binds at first body and enhances a later host anchor once',async()=>{
  const {ctx,page}=await setup();
  await page.goto(base+'/stream-'+mode,{waitUntil:'commit'});
  await page.waitForFunction(()=>!!window.QuickExit);
  assert.equal(await page.evaluate(()=>document.body),null);
  assert.equal(await page.evaluate(()=>document.readyState),'loading');
  const response=streams.get('/stream-'+mode);
  response.write('</head><body><p>First content</p>');
  await page.waitForSelector('[data-quick-exit]');
  assert.equal(await page.evaluate(()=>document.readyState),'loading');
  response.end('<a data-quick-exit class="host" href="/exit">Host Exit</a></body></html>');
  await page.waitForLoadState('domcontentloaded');
  assert.equal(await page.locator('[data-quick-exit]').count(),1);
  assert.equal(await page.locator('[data-quick-exit]').textContent(),'Host Exit');
  await ctx.close();
 });
 test(mode+' head loading arms Escape and overlay before body exists',async()=>{
  const {ctx,page}=await setup();
  let received;
  const captured=new Promise(r=>received=r);
  await page.exposeFunction('captureEarly',data=>received(data));
  await page.addInitScript(()=>window.open=()=>{window.early={covered:document.getElementById('qx-cover').style.display,title:document.title,body:!!document.body};window.captureEarly(window.early);return null;});
  await page.goto(base+'/stream-'+mode,{waitUntil:'commit'});
  await page.waitForFunction(()=>!!window.QuickExit);
  await page.evaluate(()=>{
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));

  });
  const early=await captured;
  assert.deepEqual(early,{covered:'block',title:'Weather',body:false});
  streams.get('/stream-'+mode).end();
  await page.waitForFunction(()=>location.hostname==='weather.com');
  await ctx.close();
 });
}
