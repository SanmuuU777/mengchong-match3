'use strict';
// Inline the offline edition using only Node's standard library.
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const inline=name=>{
  const type=name.endsWith('.wav')?'audio/wav':'image/webp';
  return 'data:'+type+';base64,'+fs.readFileSync(path.join(__dirname,name)).toString('base64');
};
const page=read('index.html')
  .replace('<link rel="stylesheet" href="game.css">',()=>'<style>'+read('game.css')+'</style>')
  .replace(/<script defer[^>]+><\/script>/g,'')
  .replace('</body>',()=>'<script>\n'+read('engine.js')+'\n'+read('game.js')+'\n</script>\n</body>')
  .replace(/assets\/[a-z]+\.(?:webp|wav)/g,inline);
fs.writeFileSync(path.join(__dirname,'萌宠消消乐.html'),page);
