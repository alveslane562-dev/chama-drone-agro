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
// Switch copy only when the corresponding frame is presented, including on reverse scroll.
function syncScene(n){
 const progress=(n-1)/(last-1);
 const phase=progress<.20?0:progress<.64?1:2;
 if(phase!==lastPhase){
  blocks.forEach((el,i)=>el.hidden=i!==phase);
  lastPhase=phase;
 }
 scene.style.setProperty('--shift',Math.max(0,Math.min(1,(progress-.48)/.30))*16+'%');
}
function display(n,img){
 syncScene(n);
 if(mobile.matches){
  if(root.classList.contains('still'))return;
  scene.style.setProperty('--focus',frameFocus(n)+'%');
  const zoom=Math.max(0,Math.min(1,(n-100)/60));
  scene.style.setProperty('--crop',(86-10*zoom*zoom*(3-2*zoom))+'%');
 }
 if(img){
 const w=portrait.matches?600:1280;
 if(canvas.width!==w||canvas.height!==720){canvas.width=w;canvas.height=720}
 ctx.drawImage(img,0,0);
 }
 shown=n;
 scene.classList.toggle('done',n===last);
 if(n===last&&!drawn){drawn=true;$('path').animate([{strokeDashoffset:'1'},{strokeDashoffset:'0'}],1000);}
 else if(drawn)scene.classList.add('again');
}
// Eight original WebPs per transfer. Keep compressed bytes, decode only nearby frames.
const packs=new Map(),pending=new Set(),failed=new Set(),decoding=new Set();
let generation=0,queued=false,lastPhase=-1,settle;
const packOf=n=>Math.floor((n-1)/8);
async function getPack(i){
 const id=generation;
 pending.add(i);
 try{
  const res=await fetch('assets/hd/'+(portrait.matches?'mobile':'desktop')+'-'+i+'.bin');
  if(!res.ok)throw Error(res.status);
  const data=await res.arrayBuffer(),view=new DataView(data);
  if(id!==generation)return;
  let start=32;
  const parts=[];
  for(let j=0;j<8;j++){
   const length=view.getUint32(4*j,true);
   parts.push(new Blob([new Uint8Array(data,start,length)],{type:'image/webp'}));
   start+=length;
  }
  packs.set(i,parts);
 }catch{
  if(id===generation)failed.add(i);
 }finally{
  if(id===generation){pending.delete(i);warm();prefetch()}
 }
}
function prefetch(){
 if(root.classList.contains('still'))return;
 const i=packOf(target);
 for(let d=0;d<(target===1?3:20);d++){
  for(const k of [i+d*direction,i-d*direction]){
   if(pending.size>=3)return;
   if(k>=0&&k<20&&!packs.has(k)&&!pending.has(k)&&!failed.has(k))getPack(k);
  }
 }
}
async function decode(n,individual=false){
 if(cache.has(n)||decoding.has(n))return;
 const id=generation,part=packs.get(packOf(n))?.[(n-1)%8];
 if(!part&&!individual)return;
 decoding.add(n);
 const url=part&&!individual?URL.createObjectURL(part):pattern.replace('{n}',String(n).padStart(4,'0'));
 try{
  const img=new Image();
  img.decoding='async';img.src=url;
  await img.decode();
  if(id!==generation||root.classList.contains('still'))return;
  cache.set(n,img);
  for(const k of cache.keys())if(Math.abs(k-target)>10)cache.delete(k);
  if(n===target||Math.abs(n-target)<Math.abs(shown-target))display(n,img);
 }catch{
  if(id===generation){
   if(part)packs.get(packOf(n))[(n-1)%8]=null;
   if(individual&&n===target&&!packs.size&&failed.size>=3){unavailable=true;update()}
  }
 }finally{
  if(url.startsWith('blob:'))URL.revokeObjectURL(url);
  if(id===generation){decoding.delete(n);warm()}
 }
}
function warm(){
 if(root.classList.contains('still'))return;
 for(let i=0;i<=9&&decoding.size<3;i++){
  decode(target+i*direction);
  if(i>0&&i<=3&&decoding.size<3)decode(target-i*direction);
 }
}
function paint(){
 const img=cache.get(target);
 if(img)display(target,img);
 warm();prefetch();
 clearTimeout(settle);
 if(!img)settle=setTimeout(()=>{if(shown!==target)decode(target,true)},140);
}
// A paused inline movie follows scroll position. Coalesce requests during seeks.
const film=document.createElement('video');
film.muted=true;
film.defaultMuted=true;
film.playsInline=true;
film.preload='auto';
film.disablePictureInPicture=true;
film.setAttribute('aria-hidden','true');
film.style.pointerEvents='none';
film.style.opacity='0';
canvas.before(film);
let requested=0,videoFailed=false,seekTimer;
function useFrames(){
 if(videoFailed)return;
 videoFailed=true;
 clearTimeout(seekTimer);
 film.style.opacity='0';
 film.removeAttribute('src');film.load();
 canvas.hidden=false;
 shown=0;
 update();
}
// The poster is the opening frame. Fetch the video on intent to scroll.
let engaged=false;
function engage(){
 if(engaged||root.classList.contains('still'))return;
 engaged=true;
 if(!videoFailed)scrub();
}
for(const type of ['wheel','touchstart','pointerdown']){
 addEventListener(type,engage,{passive:true,once:true});
}
addEventListener('keydown',e=>{
 if(['ArrowDown','PageDown',' ','End'].includes(e.key))engage();
});
function scrub(){
 if(!engaged)return;
 if(videoFailed||root.classList.contains('still'))return;
 if(!film.hasAttribute('src')){
  film.src='assets/cena-'+(portrait.matches?'mobile':'desktop')+'.mp4';
  clearTimeout(seekTimer);
  seekTimer=setTimeout(useFrames,6000);
  return;
 }
 if(film.readyState<2||film.seeking||requested===target)return;
 // Avoid cancelling the initial transfer with repeated range requests.
 let next=target;
 const ranges=film.buffered;
 if(ranges.length&&ranges.start(0)<.05&&ranges.end(0)<film.duration-.03){
  const safe=Math.max(0,ranges.end(0)-.09);
  next=Math.min(target,1+Math.floor(safe*24*(last-1)/191));
  if(next===requested)return;
 }
 requested=next;
 const frame=Math.round((requested-1)*191/(last-1));
 if(frame===0&&film.currentTime===0){present();return}
 film.currentTime=(frame+.25)/24;
 clearTimeout(seekTimer);
 seekTimer=setTimeout(useFrames,3000);
}
function present(){
 if(videoFailed||!requested||film.seeking||root.classList.contains('still'))return;
 // Hosts without byte-range support may report a successful seek at time zero.
 if(Math.abs(film.currentTime-(requested-1)*191/(last-1)/24)>.12){useFrames();return}
 clearTimeout(seekTimer);
 film.style.opacity='1';
 display(requested,null);
 if(requested!==target)requestAnimationFrame(scrub);
}
film.addEventListener('loadeddata',scrub);
film.addEventListener('progress',scrub);
film.addEventListener('suspend',scrub);
film.addEventListener('canplay',()=>{if(!requested)scrub()});
film.addEventListener('seeked',present);
film.addEventListener('error',useFrames);
function update(){
 if(pattern!==framePattern()){
  syncScene(1);clearTimeout(seekTimer);film.style.opacity="0";film.removeAttribute("src");film.load();requested=0;
  generation++;pattern=framePattern();pending.clear();packs.clear();decoding.clear();failed.clear();cache.clear();shown=0;unavailable=false;
  canvas.clearRect(0,0,canvas.width,canvas.height);
 }
 const still=reduced.matches||slow||(innerHeight<=580&&!shortPhone.matches)||unavailable;
 root.classList.toggle('still',!!still);
 const p=still?0:Math.min(1,Math.max(0,(parseFloat(getComputedStyle($('header')).height)-cine.getBoundingClientRect().top)/Math.max(1,cine.offsetHeight-stage.offsetHeight)));
 if(p>0)engaged=true;
 const n=p===0?1:1+Math.max(1,Math.round(p*(last-1)));
 canvas.hidden=!!still||!videoFailed;
 if(still){clearTimeout(seekTimer);film.style.opacity="0";requested=0}
 if(still){syncScene(1);scene.style.removeProperty("--focus");scene.style.removeProperty("--crop");scene.classList.remove('done');shown=0;target=1;return}
 if(n===target&&shown===target&&(videoFailed||requested===n))return;
 if(n!==target)direction=Math.sign(n-target);
 target=n;

 if(videoFailed)paint();else scrub();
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
