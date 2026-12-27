// Keep drafts outside the notebook until committed, so Escape is lossless.
const fonts={Inter:'Inter,Arial,sans-serif',Arial:'Arial,sans-serif',Georgia:'Georgia,serif',Times:'"Times New Roman",serif',Verdana:'Verdana,sans-serif',Mono:'"Courier New",monospace'}
const alignments=['left','center','right','justify']
const family=o=>Object.hasOwn(fonts,o.family)?fonts[o.family]:fonts.Inter
const fontCSS=o=>`${o.italic?'italic ':''}${o.bold===false?'400':'700'} ${o.font||19}px ${family(o)}`
const fontAttrs=o=>`font-family="${esc(family(o))}" font-size="${o.font||19}" font-weight="${o.bold===false?400:700}" font-style="${o.italic?'italic':'normal'}" text-decoration="${o.underline?'underline':'none'}"`
function textLines(o){
 measure.font=fontCSS(o)
 const lines=[]
 for(const line of o.text.split('\n')){
  if(!o.width){lines.push({line});continue}
  const limit=Math.max(20,o.width-22)
  let part=''
  for(const token of line.match(/\S+|\s+/g)||[]){
   if(part&&measure.measureText(part+token).width>limit){
    lines.push({line:part.trimEnd(),wrap:true});part=''
    if(!token.trim())continue
   }
   if(measure.measureText(token).width<=limit){part+=token;continue}
   for(const ch of token){
    if(part&&measure.measureText(part+ch).width>limit){lines.push({line:part,wrap:true});part=''}
    part+=ch
   }
  }
  lines.push({line:part})
 }
 return lines
}
function measureText(o){
 if(o?.type!=='text')return
 const lines=textLines(o)
 o.w=o.width||Math.max(36,...lines.map(s=>measure.measureText(s.line).width+22))
 o.h=o.font*1.3*lines.length+10
}
function textMarkup(o){
 const a=o.w/2,b=o.h/2,align=o.align||'center'
 const x=align==='center'?0:align==='right'?a-11:11-a
 const anchor=align==='center'?'middle':align==='right'?'end':'start'
 if(masked(o.id))return `<rect x="${-a}" y="${-b}" width="${o.w}" height="${o.h}" fill="#183334" stroke="#64d9c2" stroke-dasharray="6 4" stroke-width="1.5"/><text text-anchor="middle" font-family="Inter,Arial" font-size="${Math.min(27,b*1.45)}" y="${Math.min(8,b*.42)}" fill="#85f4dc">[…]</text>`
 const spans=textLines(o).map(({line,wrap},i)=>{
  const spaces=(line.match(/ /g)||[]).length
  const gap=align==='justify'&&wrap&&spaces?Math.max(0,(o.w-22-measure.measureText(line).width)/spaces):0
  return `<tspan xml:space="preserve" word-spacing="${gap}" x="${x}" y="${-b+o.font+5+i*o.font*1.3}">${esc(line)}</tspan>`
 }).join('')
 return `<rect x="${-a}" y="${-b}" width="${o.w}" height="${o.h}" fill="${o.bgColor||'#131922'}" fill-opacity="${backgroundOpacity(o)}" stroke="${o.borderColor||'#617285'}" stroke-opacity="${o.borderOpacity??1}" stroke-width="${o.borderWidth||0}"/><text ${fontAttrs(o)} fill="${o.color}" text-anchor="${anchor}">${spans}</text>`
}

const backgroundOpacity=o=>o.bgOpacity??(o.bg?1:0)
let draft=null,linking=false,panelKey='',folded=false
const writer=$('writer'),panel=$('options')
const compactTools=matchMedia('(max-width:840px), (max-height:540px) and (max-width:1060px)')
function linkMarkup(o){
 if(o.type!=='text'||!o.link)return ''
 const {x,y}=o.link,dx=x-o.x,dy=y-o.y,angle=rad(o.rotate)
 // Intersect the connector with the rotated box, in the box's own axes.
 const u=Math.abs(dx*Math.cos(angle)+dy*Math.sin(angle))
 const v=Math.abs(dy*Math.cos(angle)-dx*Math.sin(angle))
 const ratio=Math.max(1,2*u/o.w,2*v/o.h)
 const c=o.linkColor||o.color,w=o.linkWidth||2.5
 return `<g data-link="${o.id}" opacity="${o.linkOpacity??1}"><line x1="${o.x+dx/ratio}" y1="${o.y+dy/ratio}" x2="${x}" y2="${y}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="${4+w}" fill="${c}" stroke="#10171d" stroke-width="2"/></g>`
}
function renderAnnotations(){
 const objects=annotations().map(e=>e.o).filter(o=>o.id!==draft?.id)
 const all=draft?.kind==='text'?objects.concat(draft.value):objects
 $('links').innerHTML=all.map(linkMarkup).join('')
 $('objects').innerHTML=objects.map(o=>renderItem(o)).join('')
}
function startLink(){
 const o=draft?.value||one()
 if(o?.type!=='text')return
 linking=true;board.classList.add('linking');document.activeElement?.blur()
 textInspector()
 if(compactTools.matches)setFolded(true)
 toast('Tap a point on the anatomy. Esc cancels.',5000)
}
function cancelLink(){
 linking=false;board.classList.remove('linking');toast('');inspector()
}
function pickLink(pt){
 const f=figureAt(pt)
 if(!f&&(!inkBounds||pt.x<inkBounds.x||pt.x>inkBounds.x+inkBounds.w||pt.y<inkBounds.y||pt.y>inkBounds.y+inkBounds.h)){
  toast('Pick a spot inside an illustration.');return
 }
 setLink({...pt,figureId:f?.id})
}
function setLink(link){
 const o=draft?.value||one()
 if(o?.type!=='text')return
 if(!draft)before()
 if(link){o.link=link;delete o.figureId}
 else{delete o.link;o.figureId=figureAt(o)?.id}
 linking=false;board.classList.remove('linking');toast('')
 if(draft){previewWriting();$('writing').focus({preventScroll:true})}
 else{render();save()}
 textInspector()
}
function setFolded(value){
 folded=value;panel.hidden=value;$('openTools').hidden=!value
}
function hideInspector(){
 panel.hidden=true;$('openTools').hidden=true;panelKey=''
 panel.replaceChildren();linking=false;board.classList.remove('linking')
}
function showInspector(title,html){
 const key=draft?'draft'+draft.value.id:noteId||selection.join(',')
 const oldScroll=key===panelKey?panel.scrollTop:0
 if(key!==panelKey){folded=compactTools.matches;panelKey=key}
 panel.innerHTML=`<div class="paneHead"><h2>${esc(title)}</h2>${btn('foldPanel','next','Collapse tools')}</div>${html}`
 $('openTools').innerHTML=icon('panel',16)+'<span>'+esc(title)+'</span>'
 setFolded(folded);panel.scrollTop=oldScroll
}
const objectActions=()=>`<div class="objectActions">${btn('turn','rotate','Rotate 15° (R)')}${btn('duplicate','copy','Duplicate (Ctrl D)')}${btn('inspectMenu','dots','Layer and order')}${btn('delete','trash','Delete selection')}${btn('dismiss','check','Done','on')}</div>`
const styleInput=(key,title,val,attrs='')=>`<input aria-label="${title}" title="${title}" data-style="${key}" value="${val}" ${attrs}>`
function colorControl(key,title,color,opacity,alpha,width,weight){
 const pct=Math.round(alpha*100)
 return `<section class="skin"><div class="property"><b>${title}</b>${styleInput(key,title+' color',color,'type="color"')}${width?`<label>${styleInput(width,title+' width',weight,'type="number" min="'+(width==='borderWidth'?0:1)+'" max="16" step="0.5"')} px</label>`:''}</div>
 <label class="fade">Opacity ${styleInput(opacity,title+' opacity',pct,'type="range" min="0" max="100"')}<output>${pct}%</output></label></section>`
}
function typeControls(o,full){
 const toggle=(k,label,caption,active=o[k])=>`<button type="button" title="${label}" aria-label="${label}" aria-pressed="${!!active}" class="${active?'on':''}" data-format="${k}">${caption}</button>`
 return `<div class="typeGroup">
 <div class="property"><select data-style="family" aria-label="Font">${Object.keys(fonts).map(f=>'<option '+(f===o.family?'selected':'')+'>'+f+'</option>').join('')}</select>
 ${styleInput('font','Font size',Math.round(o.font||19),'type="number" min="6" max="'+(full?180:60)+'"')}
 ${styleInput('color','Text color',o.color,'type="color"')}</div>
 <div class="property">${toggle('bold','Bold','<b>B</b>',o.bold!==false)}${toggle('italic','Italic','<em>I</em>')}${toggle('underline','Underline','<u>U</u>')}
 ${full?`<select data-style="align" aria-label="Alignment">${alignments.map(a=>`<option value="${a}" ${a===(o.align||'center')?'selected':''}>${a[0].toUpperCase()+a.slice(1)}</option>`).join('')}</select>`:''}</div>
 ${full?`<label class="property">Box width<span>${styleInput('width','Text box width',Math.round(o.width||o.w),'type="number" min="40" max="3200"')} px</span></label>`:''}</div>`
}
function textInspector(){
 const o=draft?.value||(noteId?getLayer(noteId):one())
 if(!o)return hideInspector()
 const kind=draft?.kind||(noteId?'pathology':'text'),text=kind==='text',path=kind==='pathology'
 let html=kind==='number'?styleInput('color','Color',o.color,'type="color"'):typeControls(o,text)
 if(text){
  const link=linking?`<button data-act="cancelLink" class="secondary">Cancel link</button>`:
    `<button class="secondary" data-act="linkBox">${icon('target',16)}${o.link?'Change anchor':'Link to anatomy'}</button>${o.link?btn('unlinkBox','close','Remove link'):''}`
  html+=`<div class="linkActions">${link}</div>`+
   colorControl('bgColor','Background',o.bgColor||'#131922','bgOpacity',backgroundOpacity(o))+
   colorControl('borderColor','Border',o.borderColor||'#617285','borderOpacity',o.borderOpacity??1,'borderWidth',o.borderWidth||0)
  if(o.link)html+=colorControl('linkColor','Line',o.linkColor||o.color,'linkOpacity',o.linkOpacity??1,'linkWidth',o.linkWidth||2.5)
  html+=`<label class="fade">Overall ${styleInput('opacity','Overall opacity',Math.round(o.opacity*100),'type="range" min="5" max="100"')}<output>${Math.round(o.opacity*100)}%</output></label>`
 }
 if(draft)html+=`<div class="paneFooter"><button data-act="cancelWriting" class="secondary">Cancel</button><button data-act="finish" class="primary">${path&&!draft.pt?'Place pin':'Done'}</button></div>`
 else if(noteId)html+=`<div class="paneFooter">${btn('remove:'+noteId,'trash','Delete pathology')}<button data-act="solo:${noteId}" class="secondary">${m.solo?'All layers':'Solo'}</button><button data-act="dismiss" class="primary">Done</button></div>`
 else html+=`<button class="editAgain" data-act="editText">${icon('pen',15)}Edit text</button>`+objectActions()
 showInspector(text?'Text box':path?'Pathology pin':'Number',html)
}
function changeStyle(key,value){
 const o=draft?.value||(noteId?getLayer(noteId):one())
 if(!o)return
 if(!draft)before('style'+o.id+key)
 o[key]=value;measureText(o)
 if(draft)previewWriting()
 else{
  if(noteId){const el=$('pinNote').querySelector('[data-field=name]');el.style.color=o.color;el.style.fontFamily=family(o)}
  render();save()
 }
}
panel.addEventListener('input',e=>{
 const el=e.target,k=el.dataset.style
 if(!k||!el.validity.valid||!el.value)return
 let v=el.type==='number'?Number(el.value):el.value
 if(el.type==='range'){v=Number(el.value)/100;el.nextElementSibling.value=el.value+'%'}
 changeStyle(k,v)
})
panel.addEventListener('click',e=>{
 const el=e.target.closest('[data-format]')
 if(!el)return
 const value=el.getAttribute('aria-pressed')!=='true'
 el.classList.toggle('on',value);el.setAttribute('aria-pressed',value)
 changeStyle(el.dataset.format,value)
 if(draft)$('writing').focus({preventScroll:true})
})
function startWriting(kind,pt,value,id){
 draft={kind,pt,value,id}
 const path=kind==='pathology',num=kind==='number'
 writer.className='float '+kind
 writer.innerHTML=path?`<input id="writing" autocomplete="off" aria-label="Disease or finding" maxlength="80" placeholder="Disease or finding"><textarea rows="1" id="quickNote" placeholder="Optional note" aria-label="Pathology note" maxlength="2000"></textarea>`:
 num?`<input id="writing" autocomplete="off" aria-label="Number" maxlength="4">`:
 `<textarea id="writing" rows="1" aria-label="Annotation" placeholder="Type here…" maxlength="2000"></textarea>`
 $('writing').value=path?value.name:value.text
 writer.hidden=false;previewWriting();textInspector()
 $('writing').focus({preventScroll:true});$('writing').select()
}
function moveWriter(){
 if(!draft)return
 const {pt,value:o,kind}=draft,s=zoom*fitScale
 const x=board.clientWidth/2+(pt?panX+(pt.x-550)*s:0)
 const y=pt?board.clientHeight/2+panY+(pt.y-450)*s:100
 if(kind==='text'){
  const scale=Math.max(s,Math.min(15/o.font,(board.clientWidth-26)/o.w))
  Object.assign(writer.style,{left:x+'px',top:y+'px',width:o.w+'px',height:o.h+'px',
   transform:`translate(-50%,-50%) rotate(${o.rotate}deg) scale(${scale})`,opacity:o.opacity})
 }else{
  writer.style.left=clamp(x-writer.offsetWidth/2,8,board.clientWidth-writer.offsetWidth-8)+'px'
  writer.style.top=clamp(y+16,8,board.clientHeight-writer.offsetHeight-8)+'px'
 }
}
function rgba(hex,a){return 'rgba('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(',')+','+a+')'}
function previewWriting(){
 if(!draft)return
 const o=draft.value,field=$('writing')
 if(draft.kind==='pathology'){
  o.name=field.value.trim();o.note=$('quickNote').value
 }else{o.text=field.value;measureText(o)}
 Object.assign(field.style,{fontFamily:family(o),fontStyle:o.italic?'italic':'normal',textDecoration:o.underline?'underline':'none',fontWeight:o.bold===false?'400':'700',textAlign:o.align||'left',color:o.color})
 if(draft.kind==='text'){
  field.style.fontSize=o.font+'px'
  field.style.backgroundColor=rgba(o.bgColor||'#131922',backgroundOpacity(o))
  field.style.boxShadow=`0 0 0 ${o.borderWidth||0}px ${rgba(o.borderColor||'#617285',o.borderOpacity??1)}`
 }
 renderAnnotations();moveWriter()
}
writer.oninput=previewWriting
writer.addEventListener('keydown',e=>{
 if(e.isComposing)return
 if(e.key==='Escape'){e.preventDefault();finishWriting(true);return}
 if(e.key==='Enter'&&!e.shiftKey&&(e.target.id!=='quickNote'||e.ctrlKey||e.metaKey)){
  e.preventDefault();finishWriting(false,null,true)
 }
})
function finishWriting(cancel=false,point=null,explicit=false){
 if(!draft)return
 const {kind,value:o,id,pt}=draft
 const content=kind==='pathology'?o.name:o.text.trim()
 if(!cancel&&!content&&explicit){$('writing').focus();return}
 draft=null;writer.hidden=true;writer.replaceChildren();writer.removeAttribute('style');hideInspector()
 if(cancel||!content){render();return}
 if(kind==='pathology'){
  if(pt||point)placeLayer(pt||point,o)
  else{mode={pending:o};toolUI();toast('Tap the map to place the pin.',4500)}
 }else if(id){
  const found=byId(id)
  if(found){before();Object.assign(byId(id).o,o);selection=[id];commit()}
 }else addObject(o)
}
