const test=require('node:test'),assert=require('node:assert'),fs=require('fs');
test('demo has static non-disguise metadata',()=>{const h=fs.readFileSync(__dirname+'/../demo/index.html','utf8');
assert.match(h,/<title>Quick Exit \/ A way out<\/title>/);assert.doesNotMatch(h,/<title>Weather/);
assert.match(h,/og:title/);assert.match(h,/twitter:card/);});
test('README warns about static disguise title',()=>{assert.match(fs.readFileSync(__dirname+'/../README.md','utf8'),/Never set the disguise title statically/);});
