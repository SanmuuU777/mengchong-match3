'use strict';

const Forest = (() => {
  const N = 8, size = N * N;
  const row = i => Math.floor(i / N), col = i => i % N;
  const adjacent = (a,b) => a>=0 && b>=0 && a<size && b<size &&
    Math.abs(row(a)-row(b)) + Math.abs(col(a)-col(b)) === 1;
  const pick = n => Math.floor(Math.random()*n);
  const piece = k => ({k, power: ''});
  const swap = (board,a,b) => { [board[a],board[b]] = [board[b],board[a]]; };

  // Each row specifies moves, collection targets, and an optional ice pattern.
  const levels = [
    [24,{0:10,1:10}], [23,{2:12,3:12}], [22,{4:14,5:12}],
    [25,{0:10,2:10,3:10}], [24,{1:12,4:10,5:12}], [23,{0:12,1:12,3:12}],
    [24,{2:12},1], [24,{3:14},2], [25,{1:12,4:10},3],
    [26,{0:15,2:12},4], [24,{5:14,3:14},5], [26,{1:12,2:14},6],
    [21,{0:14,3:14,4:12}], [27,{1:14,5:15},7], [26,{2:16,4:14},8],
    [23,{0:15,5:16},3], [28,{1:16,3:15},9], [25,{2:16,4:16},10],
    [20,{1:16,3:16,5:14}], [21,{0:18,2:16},5], [32,{3:16,4:18},11],
    [25,{0:18,5:18},7], [29,{1:18,2:18},12], [30,{3:20,4:20},13]
  ];
  function level(index) {
    const [moves, targets, pattern] = levels[index];
    const goals = {...targets}, ice = new Set();
    for(let i=0;i<size;i++){
      const x=Math.min(col(i),7-col(i)), y=Math.min(row(i),7-row(i));
      if ([false, x>=2&&y>=2, x===y&&x>0, x+y===3&&x*y>0, x===1&&y>=1||y===1&&x>=1,
        x+y>=4, x===3||y===3, x+y<=2&&x+y>0, x===1||y===2, x===y||x+y===3,
        x+y===3||x+y===4, x===0||y===0, (x+y)%2===1, x+y>=2][pattern]) ice.add(i);
    }
    if(ice.size) goals.ice=ice.size;
    return {moves,goals,ice};
  }
  function runs(board){
    const found=[];
    for(const d of [1,N]) for(let line=0;line<N;line++){
      const start = d===1 ? line*N : line;
      for(let a=0,b;a<N;a=b){
        b=a+1;
        while(b<N && board[start+a*d].k===board[start+b*d].k) b++;
        if(b-a>=3) found.push({d, cells:Array.from({length:b-a},(_,j)=>start+(a+j)*d)});
      }
    }
    return found;
  }
  function moves(board,firstOnly=false){
    const possible=[];
    for(let a=0;a<size;a++) for(const b of [a+1,a+N]){
      if(!adjacent(a,b)||board[a].k===board[b].k) continue;
      swap(board,a,b);
      const matched=runs(board);
      swap(board,a,b);
      if(matched.length){
        possible.push({a,b,matched});
        if(firstOnly) return possible;
      }
    }
    return possible;
  }
  function generate(){
    for(;;){
      const board=[];
      for(let i=0;i<size;i++){
        let k;
        do k=pick(6);
        while((col(i)>=2&&board[i-1].k===k&&board[i-2].k===k) ||
          (row(i)>=2&&board[i-N].k===k&&board[i-2*N].k===k));
        board.push(piece(k));
      }
      if(moves(board).length>=5) return board;
    }
  }
  function shuffle(board){
    const next=board.slice();
    for(let t=0;t<250;t++){
      for(let i=next.length-1;i>0;i--) swap(next,i,pick(i+1));
      if(!runs(next).length && moves(next,true).length) return next;
    }
    const fresh=generate();
    for(const tile of board.filter(t=>t.power)){
      const dest=fresh.find(t=>t.k===tile.k&&!t.power) || fresh.find(t=>!t.power);
      dest.power=tile.power;
    }
    return fresh;
  }
  // Compute the whole effect before animation so overlapping explosions count once.
  function resolve(board,matched,preferred=[],hammer=-1){
    const hit=new Set(), upgrades=new Map();
    if(hammer>=0) hit.add(hammer);
    for(const {cells,d} of matched){
      const cross=cells.find(i=>hit.has(i));
      cells.forEach(i=>hit.add(i));
      if(cross!==undefined && !board[cross].power) upgrades.set(cross,'bomb');
      else if(cells.length>=4){
        const choice=[...preferred, cells[Math.floor(cells.length/2)], ...cells]
          .find(i=>cells.includes(i)&&!board[i].power&&!upgrades.has(i));
        if(choice!==undefined) upgrades.set(choice,cells.length>=5?'rainbow':d===1?'row':'col');
      }
    }
    for(const i of hit){
      const {power,k}=board[i];
      if(!power) continue;
      for(let j=0;j<size;j++){
        if((power==='row' && row(i)===row(j)) || (power==='col' && col(i)===col(j)) ||
          (power==='rainbow' && k===board[j].k) ||
          (power==='bomb' && Math.max(Math.abs(row(i)-row(j)),Math.abs(col(i)-col(j)))<=1))
          hit.add(j);
      }
    }
    const cleared=[...hit].filter(i=>!upgrades.has(i));
    return {hit,cleared,upgrades};
  }
  function drop(board,{cleared,upgrades}){
    for(const [i,p] of upgrades) board[i].power=p;
    for(const i of cleared) board[i]=null;
    const distances=Array(size).fill(0);
    for(let x=0;x<N;x++){
      let write=size-N+x;
      for(let i=write;i>=0;i-=N){
        if(!board[i]) continue;
        distances[write]=(write-i)/N;
        board[write]=board[i];
        write-=N;
      }
      const n=row(write)+1;
      for(;write>=0;write-=N){
        board[write]=piece(pick(6));
        distances[write]=n;
      }
    }
    return distances;
  }
  return {N,size,row,col,adjacent,level,count:levels.length,swap,runs,moves,generate,shuffle,resolve,drop};
})();
if(typeof module!=='undefined') module.exports=Forest;
