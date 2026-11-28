(function(){
'use strict';
var started=false, weather='https://weather.com/', wiki='https://www.wikipedia.org/';
function blank(){document.title='Weather';document.documentElement.style.cssText='background:white!important;color:white!important';document.body.replaceChildren();document.body.style.cssText='margin:0!important;background:white!important';var icon=document.createElement('link');icon.rel='icon';icon.href='data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';document.head.querySelectorAll('link[rel~="icon"]').forEach(function(x){x.remove()});document.head.appendChild(icon)}
function openOne(url){var pop=null;try{pop=window.open(url,'_blank')}catch(e){}return pop}
function finish(pop,hop){var dest=pop?(hop||wiki):weather;try{location.replace(dest)}catch(e){}setTimeout(function(){try{location.replace(dest)}catch(e){}},300)}
document.querySelectorAll('[data-variant]').forEach(function(a){a.addEventListener('click',function(e){
 e.preventDefault();if(started)return;started=true;var n=Number(a.dataset.variant);blank();
 if(n===6){document.open();document.write('<!doctype html><html><head><meta charset="utf-8"><title>Weather</title><link rel="stylesheet" href="/lab/white.css"><script src="/lab/reload.js" defer><\/script></head><body><span aria-hidden="true">.</span></body></html>');document.close();return}
 setTimeout(function(){
  var pop=openOne(n===5?'/lab/hop':weather);
  if(pop&&n!==5){try{pop.opener=null}catch(e){}}
  finish(pop,n>=4?'/lab/blank?v='+n:null);
 },n===2?500:n===3?1000:250);
})});
})();