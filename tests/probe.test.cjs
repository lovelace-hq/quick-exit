const {test,before,after}=require('node:test');
const assert=require('node:assert/strict'),http=require('node:http');
const {chromium}=require('playwright');
let server,browser,base,mode='ok',exitHits=[],probeDelay=0;
const page0='<!doctype html><meta charset="utf-8"><title>S</title><script src="/quick-exit.js"></script><main>Private</main>';
before(async()=>{
server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://x');
 if(url.pathname==='/exit'){
  exitHits.push(req.method+(url.search||''));
  const send=()=>{
   if(mode==='404'){res.writeHead(404);return res.end();}
   if(mode==='destroy')return req.socket.destroy();
   if(mode==='redirect'){res.writeHead(302,{Location:'https://weather.com/'});return res.end();}
   if(mode==='nomarker'){res.writeHead(200,{'Content-Type':'text/html'});return res.end('<p>soft 404');}
   if(mode==='nohead'&&req.method==='HEAD'){res.writeHead(405);return res.end();}
   res.writeHead(200,{'Content-Type':'text/html','X-Quick-Exit':'1','Clear-Site-Data':'"cache"','Cache-Control':'no-store','Refresh':'0;url=https://weather.com/'});res.end(req.method==='HEAD'?undefined:'<p>exit');
  };
  return probeDelay&&req.method!=='GET'?setTimeout(send,probeDelay):send();
 }
 if(url.pathname==='/quick-exit.js'){res.setHeader('Content-Type','text/javascript');return res.end(require('fs').readFileSync('quick-exit.js'));}
 res.setHeader('Content-Type','text/html');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; connect-src 'self'");res.end(page0);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
browser=await chromium.launch({headless:true,args:['--no-sandbox']});
});
after(async()=>{await browser?.close();await new Promise(r=>server.close(r));});
async function setup(m,delay=0,noPopup=false){mode=m;probeDelay=delay;exitHits=[];
 const ctx=await browser.newContext();
 await ctx.route(/^https:\/\/(weather\.com|www\.wikipedia\.org)\//,r=>r.fulfill({status:200,contentType:'text/html',body:'<title>N</title>'}));
 const page=await ctx.newPage();if(noPopup)await page.addInitScript(()=>{window.open=()=>null;});
 await page.goto(base);return {ctx,page};}
const href=p=>p.locator('[data-quick-exit]').getAttribute('href');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
test('route present: verified, href /exit, exit uses /exit',async()=>{
 const {ctx,page}=await setup('ok',0,true);
 await page.waitForFunction(()=>window.QuickExit.verified===true);assert.equal(await href(page),'/exit');
 assert.equal(exitHits[0],'HEAD');
 await page.locator('[data-quick-exit]').click();await page.waitForFunction(()=>location.hostname==='weather.com');
 assert.ok(exitHits.some(h=>h==='GET'));await ctx.close();});
test('redirect route counts as verified',async()=>{const {ctx,page}=await setup('redirect');
 await page.waitForFunction(()=>window.QuickExit.verified===true);await ctx.close();});
test('HEAD 405 falls back to GET manual',async()=>{const {ctx,page}=await setup('nohead');
 await page.waitForFunction(()=>window.QuickExit.verified===true);assert.deepEqual(exitHits.slice(0,2),['HEAD','GET']);await ctx.close();});
for(const m of ['404','destroy','nomarker']){
test('route '+m+': never verified, direct to destination, /exit not used',async()=>{
 const {ctx,page}=await setup(m,0,true);
 await sleep(1200);
 assert.equal(await page.evaluate(()=>window.QuickExit.verified),false);assert.equal(await href(page),'https://weather.com/');
 const n=exitHits.length;
 await page.locator('[data-quick-exit]').click();await page.waitForFunction(()=>location.hostname==='weather.com');
 assert.equal(exitHits.length,n);await ctx.close();});}
test('unverified popup split goes weather new, wikipedia old',async()=>{
 const {ctx,page}=await setup('404');await sleep(800);
 const pp=page.waitForEvent('popup');await page.locator('[data-quick-exit]').click();const pop=await pp;
 await page.waitForFunction(()=>location.hostname==='www.wikipedia.org');await pop.waitForFunction(()=>location.hostname==='weather.com');
 assert.equal(exitHits.filter(h=>h!=='HEAD'&&h!=='GET').length,0);await ctx.close();});
test('slow probe: click never waits, direct route, late probe cannot change decision',async()=>{
 const {ctx,page}=await setup('ok',2500,true);
 assert.equal(await page.evaluate(()=>window.QuickExit.verified),false);
 const t=Date.now();await page.locator('[data-quick-exit]').click();
 await page.waitForFunction(()=>location.hostname==='weather.com',null,{timeout:2000});assert.ok(Date.now()-t<2000);
 await sleep(500);
 assert.ok(!exitHits.some(h=>h==='GET'||h.includes('destination')));await ctx.close();});
test('probe times out after 4s without verifying',async()=>{
 const {ctx,page}=await setup('ok',9000);await sleep(5200);
 assert.equal(await page.evaluate(()=>window.QuickExit.verified),false);assert.equal(await href(page),'https://weather.com/');await ctx.close();});
test('Double Escape before verification goes direct',async()=>{
 const {ctx,page}=await setup('ok',2500,true);
 await page.keyboard.press('Escape');await page.keyboard.press('Escape');
 await page.waitForFunction(()=>location.hostname==='weather.com',null,{timeout:2000});await ctx.close();});
