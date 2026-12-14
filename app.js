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
const conn=navigator.connection,slow=conn?.saveData||/2g|3g/.test(conn?.effectiveType);
// The portrait frames retain all 720 source lines and follow frameFocus.
// Use the full frame whenever the widest field view would exceed 600 px.
const portrait=matchMedia('(max-width:600px) and (max-width:calc(63svh - 46px))');
function framePattern(){
 return portrait.matches ? config.frames.mobile+'?v=720' : config.frames.desktop;
}
let pattern=framePattern();
const last=config.frames.total,cache=new Map();
let target=1,shown=0,active=0,direction=1,drawn=false;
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
function display(n,img){
 if(mobile.matches){
  if(root.classList.contains('still'))return;
  scene.style.setProperty('--focus',frameFocus(n)+'%');
  const zoom=Math.max(0,Math.min(1,(n-100)/60));
  scene.style.setProperty('--crop',(92-16*zoom*zoom*(3-2*zoom))+'%');
 }
 canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
 ctx.drawImage(img,0,0);shown=n;
 scene.classList.toggle('done',n===last);
 if(n===last&&!drawn){drawn=true;$('path').animate([{strokeDashoffset:'1'},{strokeDashoffset:'0'}],1000);}
 else if(drawn)scene.classList.add('again');
}
function fetchFrame(n){
 if(cache.has(n)||n<1||n>last||active>=5)return;
 const img=new Image(),source=pattern;active++;cache.set(n,img);
 img.onload=()=>{
  active--;if(source!==pattern){load();return}
  if(Math.abs(target-n)<Math.abs(target-shown)||n===target)display(n,img);
  for(const k of cache.keys())if(Math.abs(k-target)>12&&cache.get(k).complete)cache.delete(k);
  load();
 };
 img.onerror=()=>{
  active--;if(source!==pattern){load();return}
  if(mobile.matches){unavailable=true;update()}
  else if(n===target)root.classList.add('still');
 };
 img.src=pattern.replace('{n}',String(n).padStart(4,'0'));
}
function load(){
 if(root.classList.contains('still'))return;
 const img=cache.get(target);
 if(img?.complete&&img.naturalWidth&&shown!==target)display(target,img);
 fetchFrame(target);
 for(let i=1;i<=8;i++)fetchFrame(target+i*direction);
}
function update(){
 if(pattern!==framePattern()){
  pattern=framePattern();cache.clear();shown=0;unavailable=false;
  canvas.clearRect(0,0,canvas.width,canvas.height);
 }
 const still=reduced.matches||slow||(innerHeight<=580&&!shortPhone.matches)||(mobile.matches&&unavailable);
 root.classList.toggle('still',!!still);
 const p=still?0:Math.min(1,Math.max(0,(parseFloat(getComputedStyle($('header')).height)-cine.getBoundingClientRect().top)/Math.max(1,cine.offsetHeight-stage.offsetHeight)));
 const n=1+Math.round(Math.min(1,p/.89)*(last-1));
 scene.style.setProperty("--shift",Math.max(0,Math.min(1,(p-.48)/.40))*16+"%");
 blocks.forEach((el,i)=>el.hidden=i!==(p<.31?0:p<.76?1:2));
 $('.progress i').style.transform='scaleX('+p+')';
 canvas.hidden=!!still;
 if(still){scene.style.removeProperty("--focus");scene.style.removeProperty("--crop");scene.classList.remove('done');shown=0;target=1;return}
 if(n!==target)direction=Math.sign(n-target);
 target=n;
 if(n!==last)scene.classList.remove('done');
 if(p>0||shown||mobile.matches)load();
}
addEventListener('scroll',update,{passive:true});addEventListener('resize',update);
reduced.addEventListener('change',update);update();
