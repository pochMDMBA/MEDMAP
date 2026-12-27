function canCopyJPEG(){
 return typeof ClipboardItem!=='undefined'&&ClipboardItem.supports?.('image/jpeg')
}
function exportMenu(){
 return menuBtn('copyPage:png','copy','Copy page as PNG')+
  (canCopyJPEG()?menuBtn('copyPage:jpeg','copy','Copy page as JPEG'):'')+
  '<hr>'+menuBtn('png','image','Download page as PNG')+menuBtn('jpeg','image','Download page as JPEG')
}
async function exportPage(format,clipboard=false){
 finishWriting()
 const type='image/'+format
 const filename='MedMap-'+(map.name.replace(/[^\p{L}\p{N}]+/gu,'-')||'card')+'.'+(format==='jpeg'?'jpg':'png')
 try{
  const result=pageImage(type)
  // Start the write inside the click so browsers requiring user activation
  // can wait for the image to finish without losing clipboard access.
  if(clipboard&&navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'){
   try{
    await navigator.clipboard.write([new ClipboardItem({[type]:result})])
    toast('Page copied. Paste it into your notes.');return
   }catch{
    const blob=await result
    try{
     await navigator.clipboard.write([new ClipboardItem({[type]:blob})])
     toast('Page copied. Paste it into your notes.');return
    }catch{}
   }
  }
  download(await result,filename)
  if(clipboard)toast('Clipboard unavailable. Downloaded the image instead.',5000)
 }catch(err){console.error(err);toast('Could not render this page. Wait for all figures to load and try again.',5000)}
}
async function pageImage(type){
 const current=m,id=map.id
 await Promise.all([artReady,document.fonts.ready,...[...surfaces.values()].map(s=>s.ready)])
 if(m!==current||map.id!==id||hasArt(map)&&!art||
    (m.figures||[]).some(o=>!surfaces.get(o.id)?.img))throw Error('Incomplete page')
 paintAnatomy()
 const {l,t,r,b}=bounds(),w=r-l,h=b-t
 const title=map.name+'   /   '+systemByKey(pageSystem(map)).name+'   ·   MedMap'
 const credits=new Map()
 for(const a of sources()){
  const author=`${a.artist} · CC BY ${a.license} · creativecommons.org/licenses/by/${a.license}/`
  if(!credits.has(author))credits.set(author,[])
  credits.get(author).push(a)
 }
 const lines=[]
 for(const [author,group] of credits){
  lines.push('Adapted from '+author)
  for(const a of group)lines.push(a.name+' · '+a.url)
 }
 const top=56,total=h+top+(lines.length?26+lines.length*18:6)
 const scale=Math.min(2,6400/Math.max(w,total),Math.sqrt(16000000/(w*total)))
 const can=document.createElement('canvas')
 can.width=Math.ceil(w*scale);can.height=Math.ceil(total*scale)
 const c=can.getContext('2d')
 c.scale(scale,scale);c.fillStyle='#10151c';c.fillRect(0,0,w+1,total+1)
 c.fillStyle='#eff5fb';c.font='bold 23px Inter,Arial';c.fillText(title,22,37,w-44)
 c.font='13px Inter,Arial';c.fillStyle='#acb9c8'
 lines.forEach((line,i)=>c.fillText(line,22,top+h+15+i*18,w-44))
 c.save();c.translate(-l,top-t)
 if(map.card){
  for(const o of m.figures){
   const s=surfaces.get(o.id)
   c.save();c.translate(o.x,o.y);c.rotate(rad(o.rotate));c.globalAlpha=o.opacity
   c.globalCompositeOperation=s.screen?'screen':'source-over'
   c.drawImage(s.canvas,-o.w/2,-o.h/2,o.w,o.h);c.restore()
  }
 }else{
  c.globalCompositeOperation=baseCanvas.style.mixBlendMode==='screen'?'screen':'source-over'
  c.drawImage(baseCanvas,0,0,W,H)
 }
 c.restore()
 const styles=document.querySelector('style').textContent.split(':root')[0]
 const svg=`<svg xmlns="${ns}" width="${can.width}" height="${Math.ceil(h*scale)}" viewBox="${l} ${t} ${w} ${h}" preserveAspectRatio="none"><style>${styles}</style><defs>${defs}</defs>${annotations().map(e=>linkMarkup(e.o)).join('')}${annotations().map(e=>renderItem(e.o,true)).join('')}${pinMarkup(true)}</svg>`
 const img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
 try{img.src=url;await img.decode();c.drawImage(img,0,top,w,h)}finally{URL.revokeObjectURL(url)}
 return new Promise((resolve,reject)=>can.toBlob(blob=>blob?resolve(blob):reject(Error('Image encoding failed')),type,.94))
}
