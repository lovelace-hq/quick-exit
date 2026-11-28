const fs = require('node:fs');
const esbuild = require('esbuild');
esbuild.buildSync({entryPoints:['quick-exit.js'],outfile:'quick-exit.min.js',minify:true,legalComments:'inline',target:'es2017'});
fs.mkdirSync('demo',{recursive:true});
for(const file of ['quick-exit.js','quick-exit.min.js','exit.html','exit.js']) fs.copyFileSync(file,'demo/'+file);
