// Streaming intentionally keeps load pending; do not wait for document.fonts.ready.
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY='1';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
const {chromium,firefox}=require('playwright');
let browser,server,base;
const streams=new Map();
before(async()=>{
server=http.createServer((req,res)=>{
if(req.url==='/quick-exit.js'){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync('quick-exit.js'))}
if(req.url.startsWith('/exit')){res.setHeader('Content-Type','text/html');return res.end('<title>Exited</title>')}
if(req.url.startsWith('/stream')){
res.setHeader('Content-Type','text/html');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'none'; style-src-attr 'none'; img-src data:");
res.write('<!doctype html><html><head><script src="/quick-exit.js" '+(req.url.includes('off')?'data-initial-cover="false"':req.url.includes('delay')?'data-initial-cover-delay="300"':'')+'></script></head><body><a data-quick-exit href="/exit" style="">Exit</a><main>PRIVATE CONTENT</main>');res.write('<!--'+' '.repeat(4096)+'-->');streams.set(req.url,res);return}
res.end('done')});
await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;browser=await (process.env.INITIAL_COVER_BROWSER==='firefox'?firefox:chromium).launch(process.env.INITIAL_COVER_BROWSER==='firefox'?{headless:true,executablePath:process.env.FIREFOX_EXECUTABLE,firefoxUserPrefs:{'dom.disable_open_during_load':true}}:{headless:true,ignoreDefaultArgs:['--disable-popup-blocking']})});
after(async()=>{for(const r of streams.values())r.end('</body></html>');await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r))});
async function setup(path){const c=await browser.newContext();await c.route('https://weather.com/**',r=>r.fulfill({body:'Weather'}));const p=await c.newPage();await p.goto(base+path,{waitUntil:'commit'});await p.waitForFunction(()=>window.QuickExit&&document.querySelector('a[data-quick-exit]')?.__quickExitBound);return{p,c}}
test('initial cover is fully white over content AND Exit, pointer-transparent, under strict CSP',async()=>{
const {p,c}=await setup('/stream-white');
const x=await p.evaluate(()=>{const l=document.getElementById('qx-initial-cover'),s=getComputedStyle(l),r=l.getBoundingClientRect(),a=document.querySelector('[data-quick-exit]');return{bg:s.backgroundColor,pointer:s.pointerEvents,aria:l.getAttribute('aria-hidden'),text:l.textContent,width:r.width,height:r.height,viewport:[innerWidth,innerHeight],z:s.zIndex,anchorVisible:getComputedStyle(a).visibility,top:document.documentElement.lastElementChild===l}});
assert.equal(x.bg,'rgb(255, 255, 255)');assert.equal(x.pointer,'none');assert.equal(x.aria,'true');assert.equal(x.text,'');assert.equal(x.width,x.viewport[0]);assert.equal(x.height,x.viewport[1]);assert.equal(x.top,true);assert.equal(x.anchorVisible,'visible');
await p.screenshot({path:'/home/kit/qx-initial-cover.png'});
await p.locator('[data-quick-exit]').click();await p.waitForURL(base+'/exit?destination=other');assert.equal(c.pages().length,2);await c.close()});
test('double Escape works immediately while initial cover is active',async()=>{const {p,c}=await setup('/stream-escape');await p.keyboard.press('Escape');await p.keyboard.press('Escape');await p.waitForURL(base+'/exit?destination=other');assert.equal(c.pages().length,2);await c.close()});
test('zero-delay cover stays until load then releases without a fixed hold',async()=>{const {p,c}=await setup('/stream-load');assert.equal(await p.locator('#qx-initial-cover').count(),1);streams.get('/stream-load').end('</body></html>');await p.waitForLoadState('load');await p.waitForFunction(()=>!document.getElementById('qx-initial-cover'));assert.equal(await p.evaluate(()=>QuickExit.initialCoverDelay),0);await c.close()});
test('longer post-load hold is configurable',async()=>{const {p,c}=await setup('/stream-delay');streams.get('/stream-delay').end('</body></html>');await p.waitForLoadState('load');assert.equal(await p.locator('#qx-initial-cover').count(),1);await p.waitForFunction(()=>!document.getElementById('qx-initial-cover'));await c.close()});
test('initial cover can be disabled',async()=>{const {p,c}=await setup('/stream-off');assert.equal(await p.locator('#qx-initial-cover').count(),0);assert.equal(await p.evaluate(()=>QuickExit.initialCover),false);await c.close()});
