'use strict';
const F=require('./engine.js'),assert=require('node:assert/strict');
let seed=12345;
Math.random=()=>((seed=seed*16807%2147483647)/2147483647);
assert(!F.adjacent(7,8));
assert(!F.adjacent(1,10));
assert(F.adjacent(2,10));
for(let t=0;t<50;t++){
  const initial=F.generate();
  assert(!F.runs(initial).length);
  assert(F.moves(initial).length>=5);
  const next=F.shuffle(initial);
  assert(!F.runs(next).length);
  assert(F.moves(next,true).length);
}
const base=F.generate();
for(const [cells,power] of [[[0,1,2,3],'row'],[[0,8,16,24],'col'],[[0,1,2,3,4],'rainbow']]){
  const event=F.resolve(base,[{cells,d:cells[1]}],[0]);
  assert.equal(event.upgrades.get(0),power);
}
assert.equal(F.resolve(base,[{cells:[1,2,3],d:1},{cells:[2,10,18],d:8}]).upgrades.get(2),'bomb');
base[1].power='row';base[5].power='col';
assert.equal(F.resolve(base,[],[],1).hit.size,15);
function trial(idx){
  let {moves,goals,ice}=F.level(idx),board=F.generate();
  while(moves--){
    let opts=F.moves(board);
    if(!opts.length){board=F.shuffle(board); opts=F.moves(board)}
    for(const m of opts){
      F.swap(board,m.a,m.b);
      m.value=m.matched.flatMap(r=>r.cells).reduce((v,i)=>v+1+(goals[board[i].k]?2:0)+(ice.has(i)?4:0)+(board[i].power?5:0),0);
      F.swap(board,m.a,m.b);
    }
    const {a,b}=opts.sort((a,b)=>b.value-a.value)[0];
    F.swap(board,a,b);
    let matches=F.runs(board),preferred=[b,a];
    assert(matches.length);
    while(matches.length){
      const event=F.resolve(board,matches,preferred);
      for(const i of event.hit){
        if(ice.delete(i))goals.ice--;
        if(goals[board[i].k])goals[board[i].k]--;
      }
      F.drop(board,event);
      assert.equal(new Set(board).size,64);
      matches=F.runs(board);preferred=[];
    }
    if(!Object.values(goals).some(Boolean)) return 0;
  }
  return Object.values(goals).reduce((a,b)=>a+b);
}
const reps=Number(process.argv[2]||5);
for(let i=0;i<F.count;i++){
  const results=Array.from({length:reps},()=>trial(i));
  console.log(i+1,'wins',results.filter(v=>v===0).length,'within three',results.filter(v=>v<=3).length,'of',reps);
}
