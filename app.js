const $=s=>document.querySelector(s), root=document.documentElement;
root.classList.add('js');
function menu(open){
 $('nav').classList.toggle('open',open);
 $('button').setAttribute('aria-expanded',String(open));
}
document.addEventListener('click',e=>menu(e.target===$('button')&&!$('nav').classList.contains('open')));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('nav').classList.contains('open')){menu(false);$('button').focus()}});
document.querySelectorAll('.cta').forEach(a=>a.addEventListener('click',()=>{
 (window.dataLayer ||= []).push({event:'clique_instalar_app',local:a.closest('header')?'topo':a.closest('.cine')?'abertura':'final'});
}));
const cine=$('.cine'),stage=$('.stage'),scene=$('.scene'),canvas=$('canvas'),ctx=canvas.getContext('2d');
const blocks=[...document.querySelectorAll('.words>div:not(.actions)')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const conn=navigator.connection,slow=conn?.saveData||/2g/.test(conn?.effectiveType);
// The portrait frames retain all 720 source lines and follow frameFocus.
// Use the full frame whenever the widest field view would exceed 600 px.
const portrait=matchMedia('(max-width:600px) and (max-width:calc(63svh - 46px))');
function framePattern(){
 return portrait.matches ? config.frames.mobile+'?v=720' : config.frames.desktop;
}
let pattern=framePattern();
const last=config.frames.total,cache=new Map();
let target=1,shown=0,direction=1,drawn=false;
const mobile=matchMedia('(max-width:1000px),(max-aspect-ratio:6/5)');
const shortPhone=matchMedia('(max-width:600px) and (orientation:portrait) and (max-height:580px)');
let unavailable=false;
// Horizontal focus follows the drone, then returns to the field centre.
const focusKeys=[[1,61],[25,51],[55,54],[67,60],[81,74],[91,71],[108,50],[160,50]];
function frameFocus(n){
 const i=focusKeys.findIndex(([k])=>k>=n);
 if(i<=0)return 61;
 const [a,x]=focusKeys[i-1], [b,y]=focusKeys[i];
 const t=(n-a)/(b-a);
 return x+(y-x)*t*t*(3-2*t);
}
function display(n,img,tile=false){
 if(mobile.matches){
  if(root.classList.contains('still'))return;
  scene.style.setProperty('--focus',frameFocus(n)+'%');
  const zoom=Math.max(0,Math.min(1,(n-100)/60));
  scene.style.setProperty('--crop',(92-16*zoom*zoom*(3-2*zoom))+'%');
 }
 const w=portrait.matches?600:1280;
 if(canvas.width!==w||canvas.height!==720){canvas.width=w;canvas.height=720}
 if(tile){
  const i=(n-1)%20,sw=img.naturalWidth/5,sh=img.naturalHeight/4;
  ctx.drawImage(img,(i%5)*sw,Math.floor(i/5)*sh,sw,sh,0,0,w,720);
 }else ctx.drawImage(img,0,0);
 shown=n;
 scene.classList.toggle('done',n===last);
 if(n===last&&!drawn){drawn=true;$('path').animate([{strokeDashoffset:'1'},{strokeDashoffset:'0'}],1000);}
 else if(drawn)scene.classList.add('again');
}
// Pre-decode strips of 20 frames. Scrubbing needs no per-frame network request.
const sheets=new Map(), pending=new Set(), failed=new Set();
let generation=0, settle, queued=false, lastPhase=-1, fullPending=0;
function paint(){
 if(root.classList.contains('still'))return;
 const img=cache.get(target),sheet=sheets.get(Math.floor((target-1)/20));
 if(img)display(target,img);
 else if(sheet&&shown!==target)display(target,sheet,true);
}
async function getImage(url,priority){
 const img=new Image();
 img.fetchPriority=priority;
 img.decoding='async';
 img.src=url;
 await img.decode();
 return img;
}
async function getSheet(i){
 const id=generation;
 pending.add(i);
 try{
  const img=await getImage('assets/previa/'+(portrait.matches?'mobile':'desktop')+'-'+i+'.webp',i===0?'high':'low');
  if(id!==generation)return;
  sheets.set(i,img);
  if(i===Math.floor((target-1)/20))paint();
 }catch{
  if(id===generation)failed.add(i);
 }finally{
  if(id===generation){pending.delete(i);prefetch()}
 }
}
function prefetch(){
 if(root.classList.contains('still'))return;
 const i=Math.floor((target-1)/20);
 for(let d=0;d<8;d++){
  for(const k of [i+d*direction,i-d*direction]){
   if(pending.size>=2)return;
   if(k>=0&&k<8&&!sheets.has(k)&&!pending.has(k)&&!failed.has(k))getSheet(k);
  }
 }
}
// Restore the source detail as soon as the scroll pauses.
async function detail(n,attempt=0){
 if(n!==target||cache.has(n)||root.classList.contains('still'))return;
 if(fullPending>=2){settle=setTimeout(()=>detail(n),90);return}
 const id=generation;
 fullPending++;
 try{
  const img=await getImage(pattern.replace('{n}',String(n).padStart(4,'0')),'high');
  if(id!==generation)return;
  cache.set(n,img);
  if(cache.size>8)cache.delete(cache.keys().next().value);
  if(n===target)paint();
 }catch{
  if(id!==generation||n!==target)return;
  if(!attempt)settle=setTimeout(()=>detail(n,1),300);
  else if(!sheets.size&&failed.size===8){unavailable=true;update()}
 }finally{fullPending--}
}
function update(){
 if(pattern!==framePattern()){
  generation++;pattern=framePattern();pending.clear();sheets.clear();failed.clear();cache.clear();shown=0;unavailable=false;
  canvas.clearRect(0,0,canvas.width,canvas.height);
 }
 const still=reduced.matches||slow||(innerHeight<=580&&!shortPhone.matches)||unavailable;
 root.classList.toggle('still',!!still);
 const p=still?0:Math.min(1,Math.max(0,(parseFloat(getComputedStyle($('header')).height)-cine.getBoundingClientRect().top)/Math.max(1,cine.offsetHeight-stage.offsetHeight)));
 const n=1+Math.round(Math.min(1,p/.89)*(last-1));
 scene.style.setProperty("--shift",Math.max(0,Math.min(1,(p-.48)/.40))*16+"%");
 const phase=p<.31?0:p<.76?1:2;
 if(phase!==lastPhase){blocks.forEach((el,i)=>el.hidden=i!==phase);lastPhase=phase}
 $('.progress i').style.transform='scaleX('+p+')';
 canvas.hidden=!!still;
 if(still){scene.style.removeProperty("--focus");scene.style.removeProperty("--crop");scene.classList.remove('done');shown=0;target=1;return}
 if(n===target&&shown===target)return;
 if(n!==target)direction=Math.sign(n-target);
 target=n;
 if(n!==last)scene.classList.remove('done');
 paint();prefetch();
 clearTimeout(settle);
 settle=setTimeout(()=>detail(n),n===1?0:100);
}
function schedule(){
 if(queued)return;
 queued=true;
 requestAnimationFrame(()=>{queued=false;update()});
}
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule);
addEventListener('pageshow',schedule);
addEventListener('online',()=>{failed.clear();unavailable=false;update()});
reduced.addEventListener('change',update);
update();
