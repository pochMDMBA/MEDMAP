// Cards share the notebook and step model. Figures live above the step
// sequence, so changing a stage or isolating a disease keeps the anatomy.
const hasArt=a=>a&&!a.card&&(a.key!=='-'||!!a.img)
const artCache=new Map(), surfaces=new Map()
function artwork(a){
 const key=a.img?'image:'+a.img:a.key
 if(!artCache.has(key))artCache.set(key,loadArt(a).catch(err=>{artCache.delete(key);throw err}))
 return artCache.get(key)
}
function sourceOf(o){
 return o.img?{name:o.name,key:'-',img:o.img}:builtin.find(a=>a.id===o.source)
}
function sources(){
 return map.card?[...new Set(m.figures.map(sourceOf).filter(a=>a?.artist))]:map.artist?[map]:[]
}
function updateTitle(){
 const card=!!map.card,title=$('cardTitle'),count=m.figures?.length||0
 $('mapTitle').hidden=card;title.hidden=!card
 if(title!==document.activeElement)title.value=map.name
 $('mapTitle').textContent=map.name
 $('mapView').innerHTML=(card?`Multiselect · ${count} figure${count===1?'':'s'}`:esc(map.view))+icon('down',14)
 $('crumb').innerHTML=`<button data-act="browse">${esc(map.group)}</button>${icon('next',14)}<button data-act="views">${esc(map.name)}</button>`
 $('credit').textContent=card?(sources().length?'Illustration credits':''):map.artist?('© '+(map.key.startsWith('Heart_')?'P. J. Lynch & C. C. Jaffe':map.artist.startsWith('Database')?'DBCLS':map.artist)):''
 board.classList.toggle('emptyCard',card&&!count&&!annotations().length&&m.layers.length===1)
}
function cardMeta(id,name){
 return {id,name,card:true,group:'Multiselect',icon:'grid',key:'-',artist:'',view:'Multiselect'}
}
function nameCard(){
 const el=$('cardTitle');el.focus();el.select()
}
$('cardTitle').onkeydown=e=>{
 if(e.key==='Escape')e.target.value=map.name
 if(['Escape','Enter'].includes(e.key)){e.preventDefault();e.target.blur()}
}
$('cardTitle').onblur=e=>{
 if(!map?.card)return
 map.name=e.target.value.trim()||map.name
 e.target.value=map.name;updateTitle();treeUI();save()
}
function figure(a,p,w,h){
 return newBoardItem('figure',p,{source:a.img?'':a.id,img:a.img||'',name:a.name,w,h})
}
function makeCard(empty=false){
 const id='user-'+uid(),name=map.card&&!empty?map.name+' copy':'Multiselect '+(1+data.custom.filter(c=>c.card).length)
 const card=cardMeta(id,name),b=empty?blank():clone(m)
 if(!b.figures){
  b.figures=[]
  if(!empty&&hasArt(map)&&inkBounds){
   const f=figure(map,mid,inkBounds.w,inkBounds.h)
   b.figures.push(f)
   for(const l of b.layers){
    if(l.id!=='base'&&inside(f,l))l.figureId=f.id
    for(const o of l.seq.steps.flat())if(inside(f,o))o.figureId=f.id
   }
  }
 }
 data.custom.unshift(card);data.boards[id]=b;openMap(id,null,!empty)
}
async function saveCard(empty=false,copy=false){
 stop();finishWriting();closeSide()
 const initial=map
 if(!empty&&!map.card&&hasArt(map)){
  await artReady;if(map!==initial)return
  if(!inkBounds)return toast('Wait for the illustration to load.')
 }
 if(empty||copy||!map.card)makeCard(empty)
 save();nameCard()
}
function inside(f,p){
 const a=rad(f.rotate),dx=p.x-f.x,dy=p.y-f.y
 return Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<=f.w/2&&Math.abs(dy*Math.cos(a)-dx*Math.sin(a))<=f.h/2
}
function figureAt(p){return m.figures?.findLast(f=>inside(f,p))}
function transformPoint(p,from,to){
 const a=rad(to.rotate-from.rotate),scale=to.w/from.w,x=p.x-from.x,y=p.y-from.y
 return {x:to.x+scale*(x*Math.cos(a)-y*Math.sin(a)),y:to.y+scale*(x*Math.sin(a)+y*Math.cos(a))}
}
// Geometry is shared across stages. Follow the same figure even on hidden layers.
function moveAttachments(from,to,skip=[]){
 const ratio=to.w/from.w,turn=to.rotate-from.rotate
 for(const l of m.layers){
  if(l.figureId===to.id){
   const label=transformPoint({x:l.lx,y:l.ly},from,to)
   Object.assign(l,transformPoint(l,from,to),{lx:label.x,ly:label.y})
  }
  for(const step of l.seq.steps)for(const o of step){
   if(o.figureId!==to.id||skip.includes(o.id))continue
   Object.assign(o,transformPoint(o,from,to))
   o.w*=ratio;o.h*=ratio;o.rotate+=turn;o.size*=ratio
   if(o.font)o.font*=ratio
   if(o.width)o.width*=ratio
  }
 }
}
function followFigures(old){
 for(const a of old){
  const f=m.figures.find(x=>x.id===a.id)
  if(f&&(a.x!==f.x||a.y!==f.y||a.w!==f.w||a.rotate!==f.rotate))moveAttachments(a,f,a.w===f.w&&a.rotate===f.rotate?selection:[])
 }
}
function arrangeFigures(){
 const n=m.figures.length;if(!n)return
 before()
 const cols=Math.ceil(Math.sqrt(n*1.12)),rows=Math.ceil(n/cols)
 const w=Math.max(310,1000/cols),h=Math.max(290,730/rows)
 m.figures.forEach((f,i)=>{
  const a={...f},k=Math.min((w-50)/f.w,(h-54)/f.h)
  f.x=550+(i%cols-(Math.min(cols,n-Math.floor(i/cols)*cols)-1)/2)*w
  f.y=450+(Math.floor(i/cols)-(rows-1)/2)*h
  f.w*=k;f.h*=k;f.rotate=0
  moveAttachments(a,f)
 })
 emptyView();commit();fitAll()
}
function openSpace(fs,w,h){
 if(!fs.length)return mid
 let best,score=Infinity
 for(const f of fs)for(const [x,y] of [[1,0],[0,1],[-1,0],[0,-1]]){
  const p={x:f.x+x*((f.w+w)/2+50),y:f.y+y*((f.h+h)/2+50)}
  if(fs.some(a=>Math.abs(p.x-a.x)<(w+a.w)/2+25&&Math.abs(p.y-a.y)<(h+a.h)/2+25))continue
  const d=Math.hypot(p.x-550,(p.y-450)*1.2)
  if(d<score){score=d;best=p}
 }
 return best||{x:Math.max(...fs.map(f=>f.x+f.w/2))+w/2+60,y:450}
}
let insertQueue=Promise.resolve(),lastConverted
function insertFigure(id,point){
 const a=findMap(id)
 if(!hasArt(a))return
 stop();finishWriting();closeSide()
 const current=map.id,origin=map
 insertQueue=insertQueue.then(async()=>{
  if(current!==map.id&&(origin!==lastConverted?.from||map!==lastConverted?.to))return
  const start=map
  const [res]=await Promise.all([artwork(a),artReady])
  if(map!==start||!res||(!map.card&&hasArt(map)&&!inkBounds))return toast('Could not add this illustration.')
  const first=!map.card,group=opened,q=$('search').value
  if(first){
   makeCard()
   lastConverted={from:origin,to:map}
   opened=group;$('search').value=q
  }
  before()
  const fs=m.figures
  const h=Math.min(368,385/res.ratio),w=h*res.ratio
  if(first&&fs.length){
   const f=fs[0],original={...f},k=Math.min(1,420/f.w,465/f.h)
   f.w*=k;f.h*=k
   f.x=point&&point.x<550?805:295
   moveAttachments(original,f)
  }
  const p=point||openSpace(fs,w,h),added=figure(a,p,w,h)
  fs.push(added);emptyView();selection=[added.id];commit()
  if(!point||first||Math.abs(p.x-550)+w/2>550||Math.abs(p.y-450)+h/2>450)fitAll()
  if(first)toast('Multiselect created. Use Save card to name it.')
 }).catch(err=>{console.error(err);toast('Could not load that illustration.')})
}
$('trees').addEventListener('dragstart',e=>{
 const row=e.target.closest('[data-source]')
 if(!row)return
 e.dataTransfer.setData('application/x-medmap-figure',row.dataset.source)
 e.dataTransfer.effectAllowed='copy'
 board.classList.add('dropping');closeSide()
})
document.addEventListener('dragend',()=>board.classList.remove('dropping'))
function syncFigures(){
 const figures=m.figures||[],parent=$('figures')
 for(const [id,s] of surfaces)if(!figures.some(f=>f.id===id)){
  surfaces.delete(id);s.canvas.remove()
 }
 $('figureHits').innerHTML=figures.map(o=>`<g data-obj="${o.id}" transform="${objTransform(o)}"><rect x="${-o.w/2}" y="${-o.h/2}" width="${o.w}" height="${o.h}" fill="transparent"/></g>`).join('')
 figures.forEach((o,i)=>{
  let s=surfaces.get(o.id)
  if(!s){
   const canvas=document.createElement('canvas'),a=sourceOf(o)
   s={canvas,screen:a.key.startsWith('Heart_'),ctx:canvas.getContext('2d',{willReadFrequently:true})}
   surfaces.set(o.id,s);parent.append(canvas)
   s.ready=artwork(a).then(art=>{
    if(!art)throw Error('Missing artwork')
    s.img=art.img;paintAnatomy()
   }).catch(err=>{console.error(err);toast('Illustration unavailable. Reopen the card to retry.')})
  }
  if(parent.children[i]!==s.canvas)parent.insertBefore(s.canvas,parent.children[i]||null)
  Object.assign(s.canvas.style,{
   width:o.w+'px',height:o.h+'px',opacity:o.opacity,mixBlendMode:s.screen?'screen':'normal',
   transform:`var(--camera) translate(${o.x-mid.x}px,${o.y-mid.y}px) rotate(${o.rotate}deg) translate(-50%,-50%)`
  })
 })
}
function paintFigures(edits){
 for(const f of m.figures){
  const s=surfaces.get(f.id);if(!s?.img)continue
  const local=edits.filter(e=>Math.hypot(e.x-f.x,e.y-f.y)<(Math.hypot(e.w,e.h)+Math.hypot(f.w,f.h))/2)
   .map(e=>({...e,...transformPoint(e,f,{x:f.w/2,y:f.h/2,rotate:0,w:f.w}),rotate:e.rotate-f.rotate}))
  const scale=Math.min(2.4,1900/Math.max(f.w,f.h)),w=Math.max(1,Math.round(f.w*scale)),h=Math.max(1,Math.round(f.h*scale))
  const sig=JSON.stringify([w,h,local]);if(sig===s.signature)continue
  s.signature=sig;s.canvas.width=w;s.canvas.height=h;s.ctx.drawImage(s.img,0,0,w,h)
  distort(s.ctx,local,scale)
 }
}
