(function(){
  var dest='https://weather.com/';
  try{if(new URLSearchParams(location.search).get('destination')==='other')dest='https://www.wikipedia.org/';}catch(e){}
  try{var a=document.querySelector('main a');if(a)a.setAttribute('href',dest);}catch(e){}
  try{window.close();}catch(e){}
  try{location.replace(dest);}catch(e){}
})();
