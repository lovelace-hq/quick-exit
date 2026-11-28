const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright'),http=require('node:http'),fs=require('node:fs');
for(const engine of ['chromium','firefox','firefox-android-viewport']){
 for(const stalled of [false,true]){
 test(engine+' neutralizes before delayed popup; stalled frames='+stalled,async()=>{
 const browser=await (engine==='chromium'?chromium:firefox).launch({
  ...(engine==='chromium'?{ignoreDefaultArgs:['--disable-popup-blocking']}:{executablePath:process.env.FIREFOX_EXECUTABLE,firefoxUserPrefs:{'dom.disable_open_during_load':true}}),
  headless:true
 });
 const server=http.createServer((req,res)=>{
 if(req.url==='/quick-exit.js'){res.setHeader('Content-Type','text/javascript');return res.end(fs.readFileSync('quick-exit.js'));}
 if(req.url.startsWith('/exit'))return res.end('<title>Neutral exit</title>');
 res.end('<!doctype html><html><head><script src="/quick-exit.js"></script></head><body><p id="secret">Sensitive page contents</p><a data-quick-exit href="/exit">Exit</a></body></html>');
 });
 try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const ctx=await browser.newContext(engine.endsWith('viewport')?{
 viewport:{width:412,height:915},deviceScaleFactor:2.625,hasTouch:true,
 userAgent:'Mozilla/5.0 (Android 15; Mobile; rv:157.0) Gecko/157.0 Firefox/157.0'
 }:{});
 await ctx.route(/^https:\/\/(weather\.com|www\.wikipedia\.org)\//,r=>r.fulfill({body:'<title>Neutral</title>'}));
 const page=await ctx.newPage();let capture;
 const captured=new Promise(r=>capture=r);
 await page.exposeFunction('paintCapture',data=>capture(data));
 await page.addInitScript(stalled=>{
  if(stalled)window.requestAnimationFrame=()=>0;
  const open=window.open;
  window.open=function(...args){
   const popup=open.apply(this,args);
   window.paintCapture({elapsed:performance.now()-window.started,
    body:getComputedStyle(document.body).display,
    cover:getComputedStyle(document.getElementById('qx-cover')).backgroundColor,
    text:document.getElementById('qx-cover').textContent,
    title:document.title,allowed:!!popup,active:navigator.userActivation?.isActive});
   return popup;
  };
  document.addEventListener('click',()=>window.started=performance.now(),true);
 },stalled);
 await page.goto('http://127.0.0.1:'+server.address().port);
 const pp=page.waitForEvent('popup');
 await page.locator('[data-quick-exit]').click();
 const result=await captured;
 assert.equal(result.body,'none');assert.equal(result.cover,'rgb(255, 255, 255)');assert.equal(result.text,'');
 assert.equal(result.title,'Weather');assert.equal(result.allowed,true);
 assert.ok(result.elapsed>0&&result.elapsed<1000);
 if(stalled)assert.ok(result.elapsed>=45);
 const popup=await pp;
 await popup.waitForURL('https://weather.com/',{waitUntil:'commit'});
 console.log(engine,JSON.stringify(result));
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
 });
 }
}
