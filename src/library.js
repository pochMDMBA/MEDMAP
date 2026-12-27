// One screen per saved pathology. Old notebooks are converted in memory
// before the first write. Keep distinct, populated snapshots independently.
let tab='anatomy',pathOpen='',filing=null,recallId=''
const systemByKey=key=>systems.find(g=>g.icon===key)
const isPage=a=>!!a?.id?.startsWith('user-')
function pageSystem(a){
 if(systemByKey(a.system))return a.system
 if(systemByKey(a.icon))return a.icon
 const keys=new Set((data.boards[a.id]?.figures||[]).map(f=>sourceOf(f)?.icon).filter(Boolean))
 return keys.size===1?[...keys][0]:'body'
}
function upgradeNotebook(d){
 if(d.version!==1)return d
 const pages=[]
 for(const [key,b] of Object.entries(d.boards)){
  if(!b.layers?.length||!Array.isArray(b.stages)||b.stages.length>10)throw Error('Invalid old board')
  const source=builtin.find(a=>a.id===key)||d.custom.find(a=>a.id===key)
  if(!source)throw Error('Missing map')
  const snapshots=new Map()
  for(let i=0;i<b.stages.length;i++){
   const layers=b.layers.map(({seq,...l})=>{
    if(!Array.isArray(seq?.steps))throw Error('Missing sequence')
    let j=i
    while(j>0&&!(seq.initialized?.[j]??seq.steps[j]?.length))j--
    return {...l,items:seq.steps[j]||[]}
   })
   if(!layers.some(l=>l.items.length))continue
   const content=JSON.stringify(layers.map(l=>l.items))
   if(!snapshots.has(content)||i===b.stage-1)snapshots.set(content,{i,layers})
  }
  const variants=[...snapshots.values()]
  const primary=variants.find(s=>s.i===b.stage-1)||variants.at(-1)
  const {stage,stages,...base}=b
  d.boards[key]={...base,layers:primary?.layers||b.layers.map(({seq,...l})=>({...l,items:[]}))}
  for(const s of variants){
   if(s===primary)continue
   const id='user-'+uid()
   const a=isPage(source)?{...source}:{baseId:key}
   pages.push({...a,id,name:source.name+' · Version '+(s.i+1),system:source.system||source.icon})
   d.boards[id]=clone({...base,layers:s.layers})
  }
 }
 d.custom.push(...pages)
 d.version=2
 return d
}
function prepareNotebook(d){
 upgradeNotebook(d)
 for(const a of d.custom){
  if(a.card)Object.assign(a,cardMeta(a.id,a.name))
  else{
   const original=builtin.find(b=>b.id===a.baseId)
   const {id,name}=a
   if(original)Object.assign(a,original,{id,name})
   else Object.assign(a,{key:'-',icon:'image',group:'Multisystem',artist:'',url:'',view:'Saved screen'})
  }
  if(!systemByKey(a.system))delete a.system
 }
 return d
}
function changeTab(next,focus=''){
 tab=next;data.tab=tab
 $('search').value=''
 if(tab==='pathology')pathOpen=focus||pageSystem(map)
 else if(!keepAnatomyOpen())opened=map.card?sourceOf(m.figures[0]||{})?.icon||'heart':map.icon
 treeUI();$('trees').scrollTop=0;save()
}
function keepAnatomyOpen(){return !!systemByKey(opened)}
function libraryHeader(){
 const path=tab==='pathology'
 $('anatomyTab').setAttribute('aria-selected',!path)
 $('pathologyTab').setAttribute('aria-selected',path)
 $('studySwitch').hidden=!path
 $('cloze').checked=!showLabels
 $('search').placeholder=path?'Search pathologies':'Search anatomy'
 document.querySelector('.addHint').hidden=path
}
function pathologyTree(q,root){
 const pages=data.custom.map(a=>({name:a.name,id:a.id,system:pageSystem(a)}))
 // Include named findings on individual anatomy maps, even before the
 // first explicit save. Named screens take precedence over their own pins.
 for(const a of builtin){
  for(const l of data.boards[a.id]?.layers.slice(1)||[]){
   if(data.custom.some(c=>c.sourceMap===a.id&&data.boards[c.id]?.layers.some(pin=>pin.id===l.id))||
      pages.some(p=>p.system===a.icon&&p.name===l.name&&!p.pin))continue
   pages.push({name:l.name,id:a.id,system:a.icon,pin:l.id})
  }
 }
 const html=systems.map(g=>{
  const matches=pages.filter(p=>p.system===g.icon&&(!q||p.name.toLowerCase().includes(q)||g.name.toLowerCase().includes(q)))
  if(q&&!matches.length)return ''
  const expanded=!!q||pathOpen===g.icon
  const rows=matches.map(p=>{
   const active=p.id===map.id&&(!p.pin||m.active===p.pin)
   const target=p.id+(p.pin?':'+p.pin:'')
   return `<div class="mapRow"><button class="map ${active?'on':''}" data-act="map:${target}" title="${esc(p.name)}">${icon(p.pin?'pin':'book',14)}<span>${esc(p.name)}</span></button>${btn('renamePage:'+target,'pen','Rename '+p.name,'insertMap')}</div>`
  }).join('')
  return `<button class="sys ${g.icon===pageSystem(map)?'active':''}" data-act="pathGroup:${g.icon}" aria-expanded="${expanded}">${icon(g.icon)}${esc(g.name)}<small class="count">${matches.length}</small>${icon(expanded?'down':'next',14)}</button>${expanded?`<div class="branch">${rows||'<p class="hint">No saved pathologies yet.</p>'}</div>`:''}`
 }).join('')
 root.innerHTML=html||'<p class="hint">No matching pathologies.</p>'
}
function hideFiling(){
 filing=null;$('filePanel').hidden=true
}
function showFiling(action='save',target=map.id,pin=''){
 finishWriting();emptyView();closeSide();refresh()
 const a=findMap(target),layer=pin&&data.boards[target]?.layers.find(l=>l.id===pin)
 if(!a)return
 const editing=action==='rename',copy=action==='copy'
 const suggested=layer?.name||(isPage(a)?a.name:currentLayer().id!=='base'?currentLayer().name:m.layers[1]?.name||'')
 filing={a,layer,action}
 $('fileHeading').textContent=editing?'Rename pathology':copy?'Save a copy':'Save pathology'
 $('pageName').value=suggested+(copy?' copy':'')
 $('pageSystem').innerHTML=systems.map(g=>`<option value="${g.icon}">${esc(g.name)}</option>`).join('')
 $('pageSystem').value=pageSystem(a)
 $('pageSystem').parentElement.hidden=!!layer
 $('fileCopy').hidden=editing||copy||!isPage(a)
 $('fileSubmit').textContent=editing?'Save changes':copy?'Save copy':'Save pathology'
 $('filePanel').hidden=false;$('pageName').focus();$('pageName').select()
}
$('fileForm').onsubmit=async e=>{
 e.preventDefault()
 const name=$('pageName').value.trim(),system=$('pageSystem').value
 if(!name||!filing){$('pageName').focus();return}
 const job=filing,{a,layer,action}=job
 if(layer){
  if(map.id===a.id)before()
  layer.name=name
 }else if(isPage(a)&&action!=='copy'&&action!=='new'){
  a.name=name;a.system=system
 }else{
  if(action!=='new'&&hasArt(a)){
   await artReady
   if(filing!==job||a!==map)return
   if(!inkBounds)return toast('Wait for the illustration to load.')
  }
  makeCard(action==='new',name,system)
 }
 hideFiling()
 if(action==='new'){opened=system;changeTab('anatomy')}
 else changeTab('pathology',system)
 refresh();save()
 document.querySelector('.branch .map.on')?.scrollIntoView({block:'nearest'})
 toast('Saved under '+systemByKey(system).name)
}
$('filePanel').onkeydown=e=>{if(e.key==='Escape'){hideFiling();e.stopPropagation()}}
$('cloze').onchange=e=>setCloze(e.target.checked)
const revealed=new Set()
const masked=id=>!showLabels&&!revealed.has(id)
function setCloze(on){
 finishWriting();emptyView();showLabels=!on;revealed.clear()
 data.hideNotes=on;refresh();save()
}
function revealOne(id){
 if(revealed.has(id))revealed.delete(id)
 else revealed.add(id)
 const l=getLayer(id)
 if(l){
  const el=$('pinNote')
  recallId=revealed.has(id)&&l.note?l.id:''
  el.hidden=!recallId;el.replaceChildren()
  if(recallId){
   const body=document.createElement('p')
   body.textContent=l.note;el.append(body)
  }
 }
 render();layersUI()
}
