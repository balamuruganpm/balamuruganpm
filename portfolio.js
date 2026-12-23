import {renderer,loadModel} from './renderer.js'

const $=s=>document.querySelector(s)
const $$=s=>[...document.querySelectorAll(s)]
const root='https://github.com/balamuruganpm'
const earlier='https://github.com/Selfie-bd'
const scenes=[
  {id:'home',model:'bot',object:'astronaut',tap:'wave',color:'#ff8147',
   type:'Software Developer',title:'Hi, I’m Bala',
   text:$('#description').textContent,
   primary:['Explore projects','#rbac'],secondary:['Repositories',root+'?tab=repositories']},
  {id:'rbac',model:'key',object:'padlock',tap:'unlock',color:'#78baff',
   type:'Access control',title:'RBAC UI',
   text:'Who can edit a record, and who can only read it? I built this dashboard to manage users, assign roles and check permissions in one place.',
   tags:['React','Tailwind CSS'],primary:['Live demo','https://bala-rbac-ui.netlify.app/'],secondary:['Source code',root+'/rbac-ui']},
  {id:'vocalease',model:'voice',object:'microphone',tap:'tilt',color:'#b89aff',
   type:'Accessible chat',title:'VocalEase',
   text:'A chat app that lets people switch between speaking and typing. It transcribes speech into messages and reads text aloud.',
   tags:['React','Node.js','Socket.IO'],primary:['Source code',root+'/vocalease'],secondary:['Next project','#basket']},
  {id:'basket',model:'chart',object:'shopping basket',tap:'lift the bars',color:'#ffb35e',
   type:'Data analysis',title:'Market Basket Analysis',
   text:'Which products end up in the same basket? I used Python to find combinations that turn up together in transaction records.',
   tags:['Python','Association rules'],primary:['Source code',root+'/Market_Basket_Analysis'],secondary:['Earlier work','#selfie']},
  {id:'selfie',model:'sat',object:'satellite',tap:'flip the panels',color:'#7adfd9',
   type:'My other GitHub profile',title:'@Selfie-bd',
   text:'My earlier Python projects live here. I worked on Telegram bots that rename files, create shareable links and help manage groups.',
   tags:['Python','Telegram'],primary:['Visit @Selfie-bd',earlier],secondary:['Bot projects',earlier+'?tab=repositories&language=python']}
]
for(let i=0;i<130;i++){
  const s=document.createElement('i')
  s.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*100+'%;--a:'+(Math.random()*.58+.12)+';--d:-'+Math.random()*8+'s'
  $('#stars').append(s)
}
const canvas=$('#mesh'), wrapper=$('#model'), hint=$('#hint')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let paused=reduced.matches, spin=false, explode=false, model, current=0, generation=0, render
let yaw=0, pitch=0, time=0, split=0, impulse=0, drag=null, dirty=true
let last=performance.now(),raf=0
const cache=new Map()
const controls=$$('.controls button')
function motion(){
  document.body.classList.toggle('paused',paused)
  const label=paused?'Resume motion':'Pause motion'
  $('#motion').setAttribute('aria-label',label)
  $('#motion').title=label
  $('#motion use').setAttribute('href',paused?'#play':'#pause')
  if(paused) {setSpin(false);split=+explode;impulse=0}
  instructions()
  request()
}
function setSpin(value) {
  spin=value
  $('#spin').setAttribute('aria-pressed',spin)
}
function setExplode(value){
  explode=value
  $('#split').setAttribute('aria-pressed',explode)
  $('#split span').textContent=explode?'Assemble':'Explode'
  if(paused)split=+explode
  request()
}
function reset(){
  yaw=pitch=impulse=0
  drag=null
  setSpin(false)
  setExplode(false)
}
function request(){
  dirty=true
  if(!raf && !document.hidden)raf=requestAnimationFrame(tick)
}
function tick(now){
  raf=0
  if(!model||document.hidden)return
  const dt=Math.min(.06,(now-last)/1000)
  if(dirty||dt>=1/48){
    last=now
    if(!paused) {
      time+=dt
      if(spin)yaw+=dt*.78
      split+=(+explode-split)*(1-Math.exp(-dt*8))
      if(impulse>0)impulse=Math.max(0,impulse-dt)
    }
    render(model,yaw,pitch,time,split,Math.sin(impulse*Math.PI),+!paused)
    dirty=false
    wrapper.classList.add('ready')
  }
  if(!paused)raf=requestAnimationFrame(tick)
}
document.addEventListener('visibilitychange',request)
window.addEventListener('resize',request)
reduced.addEventListener('change',()=>{paused=reduced.matches;motion()})
$('#motion').onclick=()=>{paused=!paused;motion()}
$('#spin').onclick=()=>{
  if(paused){paused=false;motion()}
  setSpin(!spin)
}
$('#split').onclick=()=>setExplode(!explode)
$('#reset').onclick=reset
function react(){
  if(paused){setExplode(!explode);return}
  impulse=1
  request()
}
function rotate(dx,dy){
  setSpin(false)
  yaw+=dx
  pitch=Math.max(-1.36,Math.min(1.1,pitch+dy))
  request()
}
canvas.onpointerdown=e=>{
  if(!model||drag||e.button!==0)return
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,distance:0}
  setSpin(false)
}
canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  const scale=5/canvas.clientWidth
  drag.distance+=Math.abs(dx)+Math.abs(dy)
  drag.x=e.clientX
  drag.y=e.clientY
  rotate(dx*scale,dy*scale)
}
canvas.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return
  if(drag.distance<6)react()
  drag=null
}
canvas.onlostpointercapture=()=>{drag=null}
canvas.onkeydown=e=>{
  const moves={ArrowLeft:[-.24,0],ArrowRight:[.24,0],ArrowDown:[0,.2],ArrowUp:[0,-.2]}
  if(moves[e.key])rotate(...moves[e.key])
  else if(e.key==='Enter'||e.key===' ')react()
  else if(e.key==='Home')reset()
  else return
  e.preventDefault()
  e.stopPropagation()
}
const switchBy=direction=>{location.hash=scenes[(current+direction+scenes.length)%scenes.length].id}
$('#prev').onclick=()=>switchBy(-1)
$('#next').onclick=()=>switchBy(1)
document.addEventListener('keydown',e=>{
  if($('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    switchBy(e.key==='ArrowLeft'?-1:1)
    e.preventDefault()
  }
})
for(const button of $$('[data-dialog]')){
  const dialog=$('#'+button.dataset.dialog)
  button.onclick=()=>dialog.showModal()
  dialog.onclick=e=>{if(e.target===dialog&& !dialog.contains(document.elementFromPoint(e.clientX,e.clientY)?.parentNode))dialog.close()}
}
function action(id,[name,url]){
  const a=$(id)
  a.href=url
  a.querySelector('span').textContent=name
  a.querySelector('use').setAttribute('href',url.startsWith('#')?'#arrow':'#external')
}
function instructions() {
  if(!model)return
  const s=scenes[current],tap=paused?'toggle parts':s.tap
  hint.textContent='Drag to turn · Tap to '+tap
  canvas.setAttribute('aria-label','3D '+s.object+'. Drag or use arrow keys to rotate. Press Enter to '+tap+'.')
}
async function select(){
  const version=++generation
  current=Math.max(0,scenes.findIndex(s=>s.id===location.hash.slice(1)))
  const scene=scenes[current]
  const parts=location.hash==="#parts"
  model=null
  reset()
  setExplode(parts)
  split=+parts
  time=0
  document.documentElement.style.setProperty('--accent',scene.color)
  document.title=(current?scene.title+' · ':'')+'Balamurugan P M · Software Developer'
  $('#count').textContent='0'+(current+1)+' / 05'
  $('#category').textContent=scene.type
  const dot=document.createElement('span')
  dot.textContent='.'
  $('#title').replaceChildren(scene.title,dot)
  $('#title').classList.toggle('long',scene.id==='basket')
  $('#description').textContent=scene.text
  $('#tags').hidden=!scene.tags
  $('#tags').replaceChildren(...(scene.tags||[]).map(t=>{const n=document.createElement('span');n.textContent=t;return n}))
  action('#primary',scene.primary)
  action('#secondary',scene.secondary)
  $$('.dock a').forEach((link,i)=>{
    if(current===i)link.setAttribute('aria-current','page')
    else link.removeAttribute('aria-current')
  })
  wrapper.classList.remove('ready')
  $('#poster').src='./objects/'+scene.model+'.webp'
  $('#poster').alt='3D '+scene.object
  hint.textContent='Loading 3D model…'
  canvas.tabIndex=-1
  canvas.setAttribute('aria-hidden','true')
  $('.controls').hidden=false
  controls.forEach(b=>b.disabled=true)
  if(!paused){
    $('.story').animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:360,easing:'ease-out'})
    wrapper.animate([{opacity:0,transform:'scale(.83) rotate(-9deg)'},{opacity:1,transform:'scale(1) rotate(0deg)'}],{duration:490,easing:'ease-out'})
  }
  try{
    if(!cache.has(scene.model))cache.set(scene.model,loadModel(scene.model))
    const [draw,geometry]=await Promise.all([graphics,cache.get(scene.model)])
    if(version!==generation)return
    render=draw
    model=geometry
    controls.forEach(b=>b.disabled=false)
    canvas.tabIndex=0
    canvas.removeAttribute('aria-hidden')
    instructions()
    request()
  }catch(error){
    cache.delete(scene.model)
    if(version!==generation)return
    hint.textContent='3D unavailable · Select another scene or reload to retry'
    $('.controls').hidden=true
  }
}
const graphics=renderer(canvas)
motion()
window.addEventListener('hashchange',select)
select()
