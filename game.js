'use strict';
const $ = selector => document.querySelector(selector);
const {N,size,row,col} = Forest;
const names = ['小鸡','兔子','青蛙','小熊','狐狸','小猫'];
const symbols = {row:'↔',col:'↕',rainbow:'★',bomb:'✹'};
const powerNames = {row:'横消',col:'竖消',rainbow:'同色消除',bomb:'爆炸'};
const icon = name => '<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const animals = names.map((_,i)=>'<span class="animal '+(i===2?'frog':'')+'" style="--x:'+i%3*50+'%;--y:'+Math.floor(i/3)*100+'%"></span>');
const boardEl = $('#board'), modal=$('dialog'), pop=$('#pop');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const duration = ms=>reduced ? 5 : ms;
const wait = ms=>new Promise(resolve=>setTimeout(resolve,duration(ms)));
const key='forestFriends.v1';
let saved={stars:[],sound:true};
try{
  const data=JSON.parse(localStorage.getItem(key));
  if(Array.isArray(data?.stars)) saved=data;
}catch{}
function save(){
  try{localStorage.setItem(key,JSON.stringify(saved))}
  catch{toast('浏览器未允许保存进度',2500)}
}
function play(){
  if(saved.sound){
    pop.volume=.45;
    pop.currentTime=0;
    pop.play().catch(()=>{});
  }
}
function soundButton(){
  $('#audioBtn').classList.toggle('muted',!saved.sound);
  $('#audioBtn').setAttribute('aria-pressed',saved.sound);
  $('#audioBtn').title=saved.sound?'关闭音效':'开启音效';
}
$('#audioBtn').onclick=()=>{saved.sound=!saved.sound;soundButton();save();play()};
soundButton();

let index,board,moves,goals,ice,score,thresholds,tools,selected,armed,press,busy,ended;
let toastTimer,hintTimer;
const cells=Array.from({length:size},(_,i)=>{
  const cell=document.createElement('button');
  cell.className='cell';
  cell.dataset.i=i;
  cell.style.left=col(i)*12.5+'%';
  cell.style.top=row(i)*12.5+'%';
  cell.tabIndex=i===0?0:-1;
  boardEl.append(cell);
  return cell;
});
function toast(msg='',ms=1600){
  clearTimeout(toastTimer);
  $('#toast').textContent=msg;
  if(ms) toastTimer=setTimeout(()=>$('#toast').textContent='',ms);
}
function draw(){
  board.forEach(({k,power},i)=>{
    const c=cells[i];
    c.className='cell'+((row(i)+col(i))%2?' dark':'')+(ice.has(i)?' ice':'');
    c.setAttribute('aria-label',(row(i)+1)+'行'+(col(i)+1)+'列 '+names[k]+(powerNames[power]||'')+(ice.has(i)?' 冰块':''));
    c.innerHTML=animals[k];
    if(power) c.firstChild.innerHTML='<span class="power '+power+'">'+symbols[power]+'</span>';
  });
}
function statusBar(){
  $('#steps').textContent=moves;
  $('#steps').style.color=moves<6?'#dc2521':'';
  $('#score').textContent=score;
  $('#targets').innerHTML=Object.entries(goals).map(([k,n])=>
    '<div class="target '+(n?'':'done')+'" title="'+(names[k]||'冰块')+'">'+
    (animals[k]||'<span class="iceBlock"></span>')+'<b>'+(n||'✓')+'</b></div>').join('');
  $('#meter div').style.width=Math.min(100,100*score/thresholds[2])+'%';
  $('#meter').querySelectorAll('svg').forEach((s,i)=>s.classList.toggle('empty',score<thresholds[i]));
  for(const id of ['smash','mix']){
    $('#'+id+' i').textContent=tools[id];
    $('#'+id).disabled=!tools[id];
  }
}
const unlocked=()=>Math.min(Forest.count-1,saved.stars.length);
function start(i){
  if(i<0||i>unlocked()) return;
  modal.close();
  resetSelection();
  index=i;score=0;ended=busy=false;
  tools={smash:3,mix:2};
  ({moves,goals,ice}=Forest.level(i));
  const max=(moves+Math.floor(i/3))*70;
  thresholds=[Math.round(max*.28),Math.round(max*.62),max];
  $('#meter').innerHTML='<div></div>'+[28,62,99].map(v=>'<svg style="left:'+v+'%"><use href="#star"/></svg>').join('');
  $('#level').textContent='第 '+(index+1)+' 关';
  board=Forest.generate();
  draw();statusBar();
  if(ice.size) toast('消除冰块上的萌宠来破冰',2400);
}
function resetSelection(){
  press=null;selected=-1;armed=false;
  clearTimeout(hintTimer);
  toast();
  $('#smash').classList.remove('armed');
  cells.forEach(c=>c.classList.remove('selected','suggest'));
}
function animate(node,frames,ms,easing='ease-out'){
  return node.animate(frames,{duration:duration(ms),easing}).finished.catch(()=>{});
}
// How many element-widths make up one cell, measured live so iced pieces (81% wide) still land exactly.
function step(i){
  const el=cells[i].firstChild, w=el&&el.getBoundingClientRect().width;
  return w?cells[i].clientWidth/w*100:106.4;
}
function exchange(a,b){
  return Promise.all([[a,b],[b,a]].map(([i,j])=>{
    const s=step(i);
    return animate(cells[i].firstChild,[{transform:'translate(0)'},{transform:'translate('+((col(j)-col(i))*s)+'%,'+((row(j)-row(i))*s)+'%)'}],145,'ease-in-out');
  }));
}
function sparks(i){
  if(reduced)return;
  for(let j=0;j<5;j++){
    const p=document.createElement('i');
    p.style.left=(col(i)+.5)*12.5+'%';
    p.style.top=(row(i)+.5)*12.5+'%';
    p.style.background=['#fff79c','#ffb603','#fff','#91fceb','#fff'][j];
    $('#fx').append(p);
    const a=j*1.256+Math.random()*.55;
    animate(p,[{transform:'scale(1.2)'},{transform:'translate('+Math.cos(a)*6+'rem,'+Math.sin(a)*6+'rem) rotate(145deg) scale(.1)',opacity:0}],390).then(()=>p.remove());
  }
}
function points(i,add,combo){
  const p=document.createElement('b');
  p.style.left=Math.max(18,Math.min(82,(col(i)+.5)*12.5))+'%';
  p.style.top=Math.max(19,(row(i)+.5)*12.5)+'%';
  p.textContent=(combo>1?combo+' 连击  ':'')+'+'+add;
  $('#fx').append(p);
  animate(p,[{transform:'scale(.55)'},{transform:'translateY(-1rem) scale(1.1)',offset:.28},{transform:'translateY(-7rem)',opacity:0}],720).then(()=>p.remove());
}
async function playMove(a,b){
  if(blocked()||!Forest.adjacent(a,b))return;
  resetSelection();busy=true;
  await exchange(a,b);
  Forest.swap(board,a,b);
  draw();
  const matches=Forest.runs(board);
  if(!matches.length){
    toast('无法消除，已还原');
    await exchange(b,a);
    Forest.swap(board,a,b);
    draw();busy=false;
    return;
  }
  moves--;statusBar();
  await settle(matches,[b,a]);
}
async function settle(matches,preferred=[],hammer=-1){
  let combo=0;
  while(matches.length||hammer>=0){
    const event=Forest.resolve(board,matches,preferred,hammer);
    const {hit,cleared}=event;
    const add=hit.size*10*Math.min(5,++combo);
    score+=add;
    for(const i of hit){
      if(ice.delete(i)) goals.ice--;
      const k=board[i].k;
      if(goals[k])goals[k]--;
      if(hit.size<=24||i%2===0)sparks(i);
    }
    play();
    points(cleared[Math.floor(cleared.length/2)]??[...hit][0],add,combo);
    statusBar();
    await Promise.all(cleared.map(i=>animate(cells[i].firstChild,[
      {transform:'scale(1)'},{transform:'scale(1.18)',offset:.25},{transform:'scale(.05)',opacity:0}],185)));
    const distances=Forest.drop(board,event);
    draw();
    await Promise.all(distances.map((d,i)=>d && animate(cells[i].firstChild,[
      {transform:'translateY(-'+(d*step(i))+'%)'},{transform:'translateY(6%)',offset:.87},
      {transform:'translateY(0)'}],185+d*32,'ease-in')));
    matches=Forest.runs(board);preferred=[];hammer=-1;
  }
  const won=Object.values(goals).every(v=>!v);
  if(won||!moves){
    ended=true;
    if(won){
      score+=moves*60;
      statusBar();
      const stars=Math.max(1,thresholds.filter(t=>score>=t).length);
      saved.stars[index]=Math.max(saved.stars[index]||0,stars);
      save();
      await wait(390);
      result(stars);
    }else result(0);
  }else if(!Forest.moves(board,true).length){
    await rearrange(true);
  }
  busy=false;
}
function blocked(){return busy||ended||modal.open}
function select(i){
  if(blocked())return;
  if(armed){
    resetSelection();busy=true;tools.smash--;
    settle([],[],i);return;
  }
  if(Forest.adjacent(selected,i)){playMove(selected,i);return}
  const previous=selected;
  resetSelection();
  if(i!==previous){selected=i;cells[i].classList.add('selected')}
}
boardEl.onpointerdown=e=>{
  if(blocked()||!e.isPrimary||e.button!==0)return;
  const i=Number(e.target.closest('.cell')?.dataset.i);
  if(!Number.isInteger(i))return;
  boardEl.setPointerCapture(e.pointerId);
  press={i,x:e.clientX,y:e.clientY,id:e.pointerId};
};
boardEl.onpointercancel=()=>press=null;
boardEl.onpointerup=e=>{
  if(!press||press.id!==e.pointerId||blocked())return;
  const {i,x,y}=press;press=null;
  const dx=e.clientX-x,dy=e.clientY-y;
  if(!armed&&Math.max(Math.abs(dx),Math.abs(dy))>boardEl.offsetWidth/28){
    const j=i+(Math.abs(dx)>Math.abs(dy)?Math.sign(dx):N*Math.sign(dy));
    if(Forest.adjacent(i,j))playMove(i,j);
  }else select(i);
};
boardEl.onclick=e=>{if(!e.detail&&e.target.closest('.cell'))select(+e.target.closest('.cell').dataset.i)};
boardEl.onkeydown=e=>{
  const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-N,ArrowDown:N}[e.key];
  if(!offset)return;
  e.preventDefault();
  const i=+e.target.dataset.i,j=i+offset;
  if(Forest.adjacent(i,j)){cells[i].tabIndex=-1;cells[j].tabIndex=0;cells[j].focus()}
};
$('#smash').onclick=()=>{
  if(blocked()||!tools.smash)return;
  const toggle=!armed;
  resetSelection();
  if(toggle){
    armed=true;
    $('#smash').classList.add('armed');
    toast('点一只萌宠敲掉它，再点小木锤取消',0);
  }
};
async function rearrange(auto){
  resetSelection();busy=true;
  if(auto)toast('没有可用组合，已免费洗牌');
  else tools.mix--;
  statusBar();
  await animate(boardEl,[{opacity:1},{opacity:.3,transform:'scale(.96)'}],155);
  board=Forest.shuffle(board);
  draw();
  await animate(boardEl,[{opacity:.3,transform:'scale(.96)'},{opacity:1}],220);
  busy=false;
}
$('#mix').onclick=()=>{if(!blocked()&&tools.mix)rearrange(false)};
$('#tip').onclick=()=>{
  if(blocked())return;
  resetSelection();
  const options=Forest.moves(board);
  for(const m of options){
    Forest.swap(board,m.a,m.b);
    m.value=m.matched.flatMap(r=>r.cells).reduce((v,i)=>v+1+(goals[board[i].k]?2:0)+(ice.has(i)?4:0)+(board[i].power?5:0),0);
    Forest.swap(board,m.a,m.b);
  }
  const best=options.sort((a,b)=>b.value-a.value)[0];
  if(!best){rearrange(true);return}
  [best.a,best.b].forEach(i=>cells[i].classList.add('suggest'));
  hintTimer=setTimeout(resetSelection,4500);
};
function show(title,html,close=true){
  resetSelection();
  $('.popup').innerHTML='<h2 id="title">'+title+'</h2>'+html+(close?'<button class="close" aria-label="关闭" data-action="close">×</button>':'');
  if(!modal.open) modal.showModal();
}
function action(cmd,label,alt=false){
  return '<button class="action '+(alt?'alt':'')+'" data-action="'+cmd+'">'+label+'</button>';
}
function pause(){
  show('游戏暂停','<div class="rules"><p>滑动萌宠，或依次点选相邻两只。横竖连成 3 只即可消除，完成收集目标就能过关。</p><p>四连生成整行或整列消除，五连生成同色消除，交叉消除生成爆炸萌宠。再次消除特殊萌宠即可触发。</p><p>冰块上的萌宠被消除后，冰块也会破碎。道具每局补满，通关后每剩一步加 60 分。</p></div>'+action('retry','重新开始',true)+action('close','继续游戏'));
}
function map(){
  let html='<div class="levels">';
  for(let i=0;i<Forest.count;i++){
    html+='<button data-action="level" data-index="'+i+'" '+(i>unlocked()?'disabled aria-label="第 '+(i+1)+' 关未解锁"':'')+' class="'+(i===index?'current':'')+'">'+(i+1)+'<small>'+('★'.repeat(saved.stars[i]||0))+'</small></button>';
  }
  show('选择关卡',html+'</div><p>已通关 '+saved.stars.length+' / '+Forest.count+' 关</p>'+action('close',ended?'返回结算':'继续游戏'));
}
let resultStars=0;
function result(stars){
  resultStars=stars;
  const final=index===Forest.count-1;
  const html=stars?'<div class="award">'+[0,1,2].map(i=>'<span class="'+(i>=stars?'empty':'')+'">'+icon('star')+'</span>').join('')+'</div><p>剩余 '+moves+' 步，奖励 '+moves*60+' 分</p>':'<p>步数用完了，再试一次吧！</p>';
  show(stars?(final?'全部通关！':'闯关成功！'):'差一点就成功了',html+'<p>第 '+(index+1)+' 关　得分 '+score+'</p>'+action('map','选关',true)+action(stars&&!final?'next':'retry',stars&&!final?'下一关':'再玩一次'),false);
}
function closePopup(){
  if(ended){result(resultStars);return}
  modal.close();
}
modal.oncancel=e=>{e.preventDefault();closePopup()};
modal.onclick=e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  switch(btn.dataset.action){
    case 'level':{
      const n=Number(btn.dataset.index);
      if(ended||n===index||(!score&&tools.mix===2)){
        if(!ended&&n===index)modal.close();else start(n);
      }else{
        show('切换关卡','<p>本局进度将丢失，进入第 '+(n+1)+' 关吗？</p>'+action('map','返回',true)+action('switch','进入关卡'));
        $('[data-action="switch"]').dataset.index=n;
      }
      break;
    }
    case 'switch':start(+btn.dataset.index);break;
    case 'close':closePopup();break;
    case 'map':map();break;
    case 'next':start(index+1);break;
    case 'retry':start(index);break;
  }
};
$('#pauseBtn').onclick=()=>{if(!blocked())pause()};
$('#mapBtn').onclick=()=>{if(!blocked())map()};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!blocked()){
    e.preventDefault();
    if(armed||selected>=0)resetSelection();else pause();
  }
});
start(unlocked());
