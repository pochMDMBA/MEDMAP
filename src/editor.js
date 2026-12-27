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
 const spans=textLines(o).map(({line,wrap},i)=>{
  const spaces=(line.match(/ /g)||[]).length
  const gap=align==='justify'&&wrap&&spaces?Math.max(0,(o.w-22-measure.measureText(line).width)/spaces):0
  return `<tspan xml:space="preserve" word-spacing="${gap}" x="${x}" y="${-b+o.font+5+i*o.font*1.3}">${esc(line)}</tspan>`
 }).join('')
 return `<rect x="${-a}" y="${-b}" width="${o.w}" height="${o.h}" fill="${o.bg?'#131922':'transparent'}" rx="6"/><text ${fontAttrs(o)} fill="${o.color}" text-anchor="${anchor}">${spans}</text>`
}
function fontControls(o,compact=false){
 const toggle=(k,label,caption,active=o[k])=>`<button type="button" title="${label}" aria-label="${label}" aria-pressed="${!!active}" class="${active?'on':''}" data-format="${k}">${caption}</button>`
 return `<div class="format">
 <select data-style="family" title="Font" aria-label="Font">${Object.keys(fonts).map(f=>'<option '+(f===o.family?'selected':'')+'>'+f+'</option>').join('')}</select>
 <input type="number" title="Font size" aria-label="Font size" data-style="font" min="6" max="${compact?60:180}" value="${Math.round(o.font||19)}">
 ${toggle('bold','Bold','<b>B</b>',o.bold!==false)}${toggle('italic','Italic','<em>I</em>')}${toggle('underline','Underline','<u>U</u>')}
 ${compact?'':`<select data-style="align" title="Alignment" aria-label="Alignment">${alignments.map(a=>`<option value="${a}" ${a===(o.align||'center')?'selected':''}>${a[0].toUpperCase()+a.slice(1)}</option>`).join('')}</select>
 ${toggle('bg','Text background','Aa')}<label title="Text box width">↔ <input type="number" aria-label="Text box width" data-style="width" min="40" max="3200" value="${Math.round(o.width||o.w)}"></label>`}
 </div>`
}
function applyStyleInput(el,o,beforeEdit){
 if(!el.validity.valid||!el.value)return
 beforeEdit?.()
 o[el.dataset.style]=el.type==='number'?+el.value:el.value
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-format]');if(!el)return
 const key=el.dataset.format
 const editing=el.closest('#writer'),note=el.closest('#pinNote')
 const o=editing?draft?.value:note?getLayer(noteId):one()
 if(!o)return
 const value=el.getAttribute('aria-pressed')!=='true'
 if(editing){o[key]=value;previewWriting();$('writing').focus()}
 else if(note){before();o[key]=value;render();save()}
 else{modifySelected(o=>{o[key]=value;measureText(o)});return}
 el.classList.toggle('on',value);el.setAttribute('aria-pressed',value)
})
let draft=null
const writer=$('writer')
function startWriting(kind,pt,value,id){
 draft={kind,pt,value,id}
 const path=kind==='pathology',num=kind==='number'
 const caption=path?'Disease or finding':num?'Number':'Type your annotation…'
 writer.innerHTML=`<div class="writeLine"><input type="color" title="Color" aria-label="Color" data-style="color" value="${value.color}">
 ${path||num?`<input id="writing" autocomplete="off" aria-label="${caption}" maxlength="${num?4:80}" placeholder="${caption}" value="${esc(path?value.name:value.text)}">`:`<textarea id="writing" rows="2" aria-label="Annotation" placeholder="${caption}" maxlength="2000">${esc(value.text)}</textarea>`}
 ${btn('finish','check',path&&!pt?'Place pin':'Done','on')}${btn('cancelWriting','close','Cancel')}</div>
 ${num?'':fontControls(value,path)}
 ${path?'<textarea rows="1" id="quickNote" placeholder="Optional note" aria-label="Pathology note" maxlength="2000"></textarea>':''}`
 writer.hidden=false;previewWriting();moveWriter()
 $('writing').focus({preventScroll:true});$('writing').select()
}
function moveWriter(){
 if(!draft)return
 const {pt}=draft,s=zoom*fitScale,w=writer.offsetWidth,h=writer.offsetHeight
 const x=board.clientWidth/2+(pt?panX+(pt.x-550)*s:0)
 const y=pt?board.clientHeight/2+panY+(pt.y-450)*s:48
 const gap=pt?Math.min(90,(pt.h||22)*s/2+18):15
 writer.style.left=clamp(x-w/2,6,board.clientWidth-w-6)+'px'
 writer.style.top=clamp(y+gap+h>board.clientHeight-55&&y-gap-h>4?y-gap-h:y+gap,6,board.clientHeight-h-6)+'px'
}
function previewWriting(){
 if(!draft)return
 const o=draft.value,field=$('writing')
 if(draft.kind==='pathology'){
  o.name=field.value.trim();o.note=$('quickNote').value
 }else{o.text=field.value;measureText(o)}
 field.style.fontFamily=family(o);field.style.fontStyle=o.italic?'italic':'normal'
 field.style.textDecoration=o.underline?'underline':'none';field.style.fontWeight=o.bold===false?'400':'700'
 field.style.textAlign=o.align||'left';field.style.color=o.color
 if(draft.kind!=='pathology'){
  $('objects').innerHTML=annotations().filter(({o})=>o.id!==draft.id).map(({o})=>renderItem(o)).join('')+(o.text?renderItem(o):'')
 }
 moveWriter()
}
writer.oninput=e=>{
 if(e.target.dataset.style)applyStyleInput(e.target,draft.value)
 previewWriting()
}
writer.addEventListener('keydown',e=>{
 if(e.isComposing)return
 if(e.key==='Escape'){e.preventDefault();finishWriting(true);return}
 if(e.key==='Enter'&&!e.shiftKey&&e.target.tagName!=='SELECT'&&(e.target.id!=='quickNote'||e.ctrlKey||e.metaKey)){
  e.preventDefault();finishWriting(false,null,true)
 }
})
function finishWriting(cancel=false,point=null,explicit=false){
 if(!draft)return
 const {kind,value:o,id,pt}=draft
 const content=kind==='pathology'?o.name:o.text.trim()
 if(!cancel&&!content&&explicit){$('writing').focus();return}
 draft=null;writer.hidden=true;writer.replaceChildren()
 if(cancel||!content){render();return}
 if(kind==='pathology'){
  if(pt||point)placeLayer(pt||point,o)
  else{mode={pending:o};toolUI();toast('Tap the map to place the pin.',4500)}
 }else if(id){
  const found=byId(id)
  if(found){before();items(found.l,true);Object.assign(byId(id).o,o);selection=[id];commit()}
 }else addObject(o)
}

function positionInspector(){
 const el=$('options')
 el.classList.remove('above')
 if(el.hidden||!selection.length)return
 const o=one();if(!o)return
 const y=board.clientHeight/2+panY+(o.y-450)*zoom*fitScale
 const h=Math.min(80,o.h*zoom*fitScale/2)
 if(y+h+16>el.offsetTop&&y-h>el.offsetHeight+78)el.classList.add('above')
}
