/* Reused from pochMDMBA/RIVALSNOTEBOOK — index.html, Playbook.
   Standalone SVG stage and save model for anatomy maps. */
function penArrowGeometry(points, size=2.5, half=1.35){
    if(!Array.isArray(points)||points.length<2)return null;
    const pts=points.map(p=>({x:Number(p.x),y:Number(p.y)})).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
    if(pts.length<2)return null;
    const tip=pts[pts.length-1];
    // Find the last genuinely distinct point. Pointer events can produce duplicate
    // coordinates, which otherwise make the arrow direction unstable.
    let segmentStart=pts.length-2;
    while(segmentStart>=0&&Math.hypot(tip.x-pts[segmentStart].x,tip.y-pts[segmentStart].y)<.001)segmentStart--;
    if(segmentStart<0)return null;
    // Use a trailing look-back distance, not only the final pointer event. This
    // prevents a tiny release wiggle from rotating a long horizontal arrow vertical.
    const pathLength=pts.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-pts[i].x,p.y-pts[i].y),0);
    const lookBack=Math.max(8,Math.min((Number(size)||24)*.38,pathLength*.12));
    while(segmentStart>0&&Math.hypot(tip.x-pts[segmentStart].x,tip.y-pts[segmentStart].y)<lookBack)segmentStart--;
    const directionStart=pts[segmentStart];
    const dx=tip.x-directionStart.x,dy=tip.y-directionStart.y,len=Math.hypot(dx,dy)||1;
    const ux=dx/len,uy=dy/len,px=-uy,py=ux;
    const arrowLength=Math.max(.5,Math.min(Number(size)||.5,Math.max(.5,len*.9)));
    const baseCenter={x:tip.x-ux*arrowLength,y:tip.y-uy*arrowLength};
    const halfWidth=Math.max(.5,Number(half)||.5);
    const baseLeft={x:baseCenter.x+px*halfWidth,y:baseCenter.y+py*halfWidth};
    const baseRight={x:baseCenter.x-px*halfWidth,y:baseCenter.y-py*halfWidth};

    // Trim the polyline by walking backwards from the tip by arrowLength. The
    // returned shaft endpoint is exactly the midpoint of the triangle's base.
    let remaining=arrowLength,cutIndex=pts.length-1,shaftEnd=baseCenter;
    while(cutIndex>0){
      const a=pts[cutIndex-1],b=pts[cutIndex],seg=Math.hypot(b.x-a.x,b.y-a.y);
      if(seg>=remaining-.0001){
        const t=(seg-remaining)/Math.max(seg,.0001);
        shaftEnd={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
        break;
      }
      remaining-=seg;cutIndex--;
    }
    const shaftPoints=pts.slice(0,Math.max(1,cutIndex));
    if(!shaftPoints.length)shaftPoints.push(pts[0]);
    const last=shaftPoints[shaftPoints.length-1];
    if(Math.hypot(last.x-shaftEnd.x,last.y-shaftEnd.y)>.001)shaftPoints.push(shaftEnd);
    else shaftPoints[shaftPoints.length-1]=baseCenter;
    // Guard against tiny/short strokes: the base midpoint remains canonical.
    shaftPoints[shaftPoints.length-1]=baseCenter;
    const headD=`M ${tip.x} ${tip.y} L ${baseLeft.x} ${baseLeft.y} L ${baseRight.x} ${baseRight.y} Z`;
    return {tip,baseCenter,baseLeft,baseRight,shaftPoints,headD,normal:{x:px,y:py},unit:{x:ux,y:uy}};
  }
function fileToBoardImage(file,done){
    if(!file||!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type)){toast('Choose a PNG, JPG, WEBP or GIF image.');return;}
    if(file.size>15*1024*1024){toast('That image is too large. Choose an image under 15 MB.');return;}
    const reader=new FileReader();reader.onload=()=>{
      const img=new Image();img.onload=()=>{
        const max=1400,ratio=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
        const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
        const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);
        const type=file.type==='image/png'?'image/png':'image/jpeg';
        let data=canvas.toDataURL(type,type==='image/png'?undefined:.86);
        if(data.length>1800000){const factor=Math.min(.72,Math.sqrt(1700000/data.length));const smaller=document.createElement('canvas');smaller.width=Math.max(1,Math.round(canvas.width*factor));smaller.height=Math.max(1,Math.round(canvas.height*factor));const smallCtx=smaller.getContext('2d');smallCtx.fillStyle='#fff';smallCtx.fillRect(0,0,smaller.width,smaller.height);smallCtx.drawImage(canvas,0,0,smaller.width,smaller.height);data=smaller.toDataURL('image/jpeg',.78);}
        done(data,String(file.name||'Image').slice(0,120));
      };img.onerror=()=>toast('This image could not be opened.');img.src=String(reader.result||'');
    };reader.onerror=()=>toast('Could not read the image.');reader.readAsDataURL(file);
  }
function setZoomAt(next, clientX, clientY) {
    const target = Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,Math.round(next*100)/100));
    if (Math.abs(target-zoom) < .001) return;
    const rect = board.getBoundingClientRect();
    const centerX = rect.left + board.clientLeft + board.clientWidth/2;
    const centerY = rect.top + board.clientTop + board.clientHeight/2;
    const dx = Number(clientX)-centerX, dy = Number(clientY)-centerY;
    const ratio = target/zoom;
    // Keep the exact world point below the pointer stationary while the stage scales.
    panX = panX*ratio + dx*(1-ratio);
    panY = panY*ratio + dy*(1-ratio);
    zoom = target;
    applyZoom();
  }
/* Playbook sequence, rn-v1412-playbook-sequence.js. Inherit unvisited
   stages, retaining edits in stages the learner has already visited. */
  const STEP_COUNT = 10;
  const clone = value => {
    try { return JSON.parse(JSON.stringify(value ?? null)); }
    catch (_) { return Array.isArray(value) ? value.slice() : value; }
  };
  const normalizeItems = value => {
    return Array.isArray(value) ? clone(value) : [];
  };
  const clampStep = value => Math.max(1, Math.min(STEP_COUNT, Math.trunc(Number(value) || 1)));
  function normalizeRecord(raw, fallbackItems) {
    const sourceSteps = Array.isArray(raw?.steps) ? raw.steps : [];
    const sourceInitialized = Array.isArray(raw?.initialized) ? raw.initialized : null;
    const fallback = Array.isArray(fallbackItems) ? fallbackItems : [];
    const steps = Array.from({length:STEP_COUNT}, (_, index) => {
      if (Array.isArray(sourceSteps[index])) return normalizeItems(sourceSteps[index]);
      return index === 0 ? normalizeItems(fallback) : [];
    });
    const initialized = Array.from({length:STEP_COUNT}, (_, index) => {
      if (sourceInitialized) return sourceInitialized[index] === true;
      // Older records had no initialization flags. Non-empty saved steps are
      // established snapshots; an empty later step inherits from its predecessor.
      return index === 0 || steps[index].length > 0;
    });
    initialized[0] = true;
    return {activeStep:clampStep(raw?.activeStep),steps,initialized};
  }
  function initializeThroughStep(stepNumber) {
    if (!record) return;
    const target = clampStep(stepNumber);
    for (let index = 1; index < target; index++) {
      if (record.initialized[index]) continue;
      record.steps[index] = clone(record.steps[index - 1] || []);
      record.initialized[index] = true;
    }
  }




const $=id=>document.getElementById(id), qa=(s,c=document)=>Array.from(c.querySelectorAll(s))
const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
panel:'M3 4h18v16H3z M9 4v16',book:'M12 6Q7 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14',search:'M17 17l5 5 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',down:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',back:'M15 6l-6 6 6 6',undo:'M3 12h12a6 6 0 0 1 6 6 M8 7l-5 5 5 5',redo:'M21 12H9a6 6 0 0 0-6 6 M16 7l5 5-5 5',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9c0-4 7-4 6 .5-.4 1.8-3 1.6-3 4m0 3.5v.2',download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',folder:'M3 6h7l2 3h9v11H3z',plus:'M5 12h14M12 5v14',minus:'M5 12h14',fit:'M9 5H5v4m10-4h4v4M5 15v4h4m10-4v4h-4M10 10h4v4h-4z',expand:'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4',collapse:'M4 8h4V4m12 4h-4V4M8 20v-4H4m16 0h-4v4',close:'M6 6l12 12M18 6 6 18',check:'m4 12 5 5L20 6',cloud:'M6 18a5 5 0 0 1-.1-10A7 7 0 0 1 19 9a4.5 4.5 0 0 1 0 9M8 14l3 3 5-5',
eye:'M2 12Q12-4 22 12 12 28 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',off:'m3 3 18 18M9 5q7-2 13 7l-3 4M6 7l-4 5q6 10 15 6M10 10a3 3 0 0 0 4 4',
layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
heart:'M12 21C10 19 2 14 2 8a5.5 5.5 0 0 1 10-2 5.5 5.5 0 0 1 10 2c0 6-8 11-10 13 M5 11h4l2-3 2 6 2-3h4',
vascular:'M10 21V10Q10 4 4 3M14 21V10q0-6 6-7m-8 2V2m-2 11-6-3m10 6 6-3',lung:'M12 2v8m0-1-5 5m5-5 5 5M9 6C6 5 1 15 2 19q1 3 7 0 1-1 1-7M15 6c3-1 8 9 7 13q-1 3-7 0-1-1-1-7',gut:'M8 2v5c0 3 3 3 4 0 2-5 10-3 9 5-1 7-6 10-12 7-3-1-4 0-4 3m0-20v5q0 3 3 5c1 3-6 2-6 10',renal:'M9 9c3-7-5-8-7 0-2 10 6 10 7 5q-2-3 0-5zm6 0c-3-7 5-8 7 0 2 10-6 10-7 5q2-3 0-5zM8 11q3 0 3 4v6m5-10q-3 0-3 4v6',
brain:'M12 5a3.5 3.5 0 0 0-7 1q-4 1-2 6-3 5 2 6c1 5 7 4 7 0V5a3.5 3.5 0 0 1 7 1q4 1 2 6 3 5-2 6c-1 5-7 4-7 0M5 6q0 3 3 3m11-3q0 3-3 3M5 18q0-3 3-3m11 3q0-3-3-3',
endo:'M11 9C2-3 2 8 4 16q2 8 7 0h2q5 8 7 0c2-8 2-19-7-7zm1-7v4',bone:'M13 5q-1-5 4-3 2 0 2 3 5 0 3 4-1 2-4 2l-7 7q1 5-4 4-2 0-2-3-5 0-3-4 1-2 4-2z',
skin:'M2 6q5-3 10 0t10 0v14H2zM2 11q5-3 10 0t10 0M6 15h.1m6 1h.1m6 0h.1',blood:'M12 2C9 7 5 10 5 15a7 7 0 0 0 14 0c0-5-4-8-7-13M9 15q0 2 2 3',shield:'M12 2 3 6v6q1 6 9 10 8-4 9-10V6zM9 12h6m-3-3v6',uterus:'M8 7q4-2 8 0 6-5 6 1t-4 1M8 7Q2 2 2 8t4 1M7 7q0 5 3 8v6m7-14q0 5-3 8v6M10 16h4',
male:'M16 14a7 7 0 1 1-14 0 7 7 0 1 1 14 0M14 9l7-7h-6m6 0v6',preg:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M16 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 12c-5 4 3 8 6 4l-3-1',body:'M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M2 9l8 2-3 11m15-13-8 2 3 11',
select:'M4 3l6 18 3-8 8-3z',hand:'M7 12V5a1.6 1.6 0 1 1 3 0v5-7a1.6 1.6 0 0 1 3 0v7-6a1.6 1.6 0 0 1 3 0v7-4a1.6 1.6 0 1 1 3 0v8q0 7-7 7-4 0-6-4l-4-6q-1-4 2-2l3 3',pen:'M4 16 17 3q1-1 4 2l-1 2L8 20l-5 1zM14 6l4 4',highlight:'M16 2 5 13l6 6L22 8M6 14l-3 5 2 2 5-3M2 22h11',eraser:'M3 13 14 2l8 8-11 11H8l-5-5zM8 8l8 8M11 21h11',arrow:'M4 20 20 4M7 4h13v13',line:'M4 20 20 4',shapes:'M4 4h12v12H4z M13 16a5 5 0 1 0 3-5',rect:'M3 5h18v14H3z',circle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',triangle:'M12 3 2 21h20z',diamond:'M12 2 2 12l10 10 10-10z',text:'M4 8V4h16v4M12 4v16m-4 0h8',number:'M10 3 6 21M18 3l-4 18M3 9h18M2 15h18',image:'M3 3h18v18H3zM3 18l6-6 4 4 3-3 5 5M17 8a1.5 1.5 0 1 0-3 0 1.5 1.5 0 1 0 3 0',
play:'M6 4 20 12 6 20z',pause:'M8 5v14M16 5v14',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',copy:'M8 8h13v13H8zM5 16H3V3h13v2',rotate:'M21 10a9 9 0 1 0-2 8M21 3v7h-7',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6m0-10v.4',target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6',pin:'M12 22C7 16 5 13 5 9a7 7 0 1 1 14 0q0 5-7 13zM14 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0',bolt:'M13 2 4 14h7l-1 8 10-13h-7z',dots:'M5 12h.1M12 12h.1M19 12h.1',drag:'M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1',note:'M4 3h16v13l-5 5H4zM14 21v-6h6M8 8h8m-8 4h5'
}
const icon=(n,z=18)=>`<svg class="ico" width="${z}" height="${z}" viewBox="0 0 24 24" fill="${n==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${['dots','drag'].includes(n)?3.2:1.75}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]||paths.grid}"/></svg>`
const btn=(a,i,t,cl='')=>`<button class="${cl}" data-act="${a}" title="${esc(t)}" aria-label="${esc(t)}">${icon(i)}</button>`
qa('[data-i]').forEach(el=>{el.innerHTML=icon(el.dataset.i);if(el.title)el.setAttribute('aria-label',el.title)})



const defs=`<linearGradient id="wall" x2="0" y2="1"><stop stop-color="#782139"/><stop offset=".22" stop-color="#f47778"/><stop offset=".36" stop-color="#ffabab"/><stop offset=".6" stop-color="#ef515a"/><stop offset="1" stop-color="#952542"/></linearGradient>
<linearGradient id="gold" x2=".2" y2="1"><stop stop-color="#fff6b7"/><stop offset=".45" stop-color="#ffc452"/><stop offset="1" stop-color="#d27a27"/></linearGradient>
<radialGradient id="clot" cx=".38" cy=".25" r=".85"><stop stop-color="#ff907b"/><stop offset=".5" stop-color="#e73b51"/><stop offset="1" stop-color="#791233"/></radialGradient>
<radialGradient id="swelling"><stop stop-color="#ffbf76"/><stop offset=".43" stop-color="#ff6040" stop-opacity=".88"/><stop offset="1" stop-color="#f22b54" stop-opacity="0"/></radialGradient>
<radialGradient id="purple" cx=".38" cy=".24" r=".8"><stop stop-color="#eccaff"/><stop offset=".57" stop-color="#be7acc"/><stop offset="1" stop-color="#734486"/></radialGradient>
<linearGradient id="wat" x2="1" y2="1"><stop stop-color="#c3f5ff"/><stop offset=".56" stop-color="#53c4eb"/><stop offset="1" stop-color="#2b65b5"/></linearGradient>`
$('effects').innerHTML=defs
const vessel=(d='M3 24H97V56H3Z',extra='')=>`<path d="${d}" fill="url(#wall)" stroke="#ff9795" stroke-width="1.5"/>${extra}`
const cells=(a,col='clot')=>a.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${col})"/>`).join('')
const clot=cells([[35,39,16],[60,36,17],[47,23,13],[46,55,12],[63,50,12],[25,48,9],[39,40,12],[57,42,10],[74,34,7],[48,35,7],[29,27,8]])
const drop=(x,y,s,c)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 -30 Q-8 -15 -16 -4 A19 19 0 1 0 16 -4 Q8 -15 0 -30" fill="url(#${c})"/><path d="M-10 3q-4 11 6 15" fill="none" stroke="#fff" opacity=".65" stroke-linecap="round" stroke-width="3.5"/></g>`
const plaques=`<path d="M13 53Q21 52 30 42T52 41T70 42T91 54Z" fill="url(#gold)" stroke="#fff0ae" stroke-width="2"/>${cells([[34,48,4],[40,42,4],[48,48,6],[54,50,3],[66,49,5]],'gold')}`
const tear=`<path d="M39 15 51 34 35 32 59 63 53 40 67 44 53 16Z" fill="#581028" stroke="#ffc2b0" stroke-width="2"/>`
const flowline=(y,delay)=>`<path class="moving" d="M7 ${y}H78" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-dasharray="14 10" style="animation-delay:${delay}s"/><path fill="currentColor" d="M69 ${y-10}l23 10-23 10Z"/>`
const symbols={
dilate:['Dilate',vessel('M3 28C28 28 26 11 50 11S72 28 97 28V52C72 52 74 69 50 69S28 52 3 52Z'),110,148],
narrow:['Narrow',vessel('M3 18C27 18 26 33 50 33S73 18 97 18V62C73 62 74 47 50 47S27 62 3 62Z'),100,126],
aneurysm:['Aneurysm',vessel('M3 31C30 31 23 7 50 7S70 31 97 31V49C70 49 77 73 50 73S30 49 3 49Z','<path d="M32 25q10-17 29-10" stroke="#ffc5b0" fill="none" stroke-width="4" stroke-linecap="round"/>'),132,86],
dissection:['Dissection',vessel('M3 17H97V63H3Z','<path d="M4 32Q25 22 45 41T96 48V56Q64 66 40 47T4 37Z" fill="#921c3f"/><path d="M4 30Q25 20 45 39T96 46" stroke="#ffceb9" stroke-width="4" fill="none"/>'),149,67],
plaque:['Plaque',plaques,96,78,vessel()+`<path d="M3 31H97V51H3Z" fill="#9d2237"/>`+plaques],
thrombus:['Thrombus',clot,84,67],
block:['Obstruction',vessel('M3 20H97V60H3Z','<path d="M3 28H97V52H3Z" fill="#7e142d"/>'+cells([[40,36,9],[54,40,13],[43,45,8],[63,43,7]],'gold')),120,70],
rupture:['Rupture',tear+drop(72,19,.52,'clot')+drop(31,59,.43,'clot'),106,85,vessel()+tear+drop(72,19,.52,'clot')+drop(31,59,.43,'clot')],
bleed:['Bleeding',drop(48,41,1.14,'clot')+drop(78,31,.54,'clot')+drop(18,54,.47,'clot'),85,68],
flow:['Blood flow',flowline(26,0)+flowline(54,-.25),128,60],
inflame:['Inflammation','<ellipse cx="50" cy="40" rx="49" ry="39" fill="url(#swelling)"/><g fill="#ffe1b5" opacity=".64"><circle cx="45" cy="36" r="3"/><circle cx="62" cy="43" r="4"/><circle cx="39" cy="51" r="3"/></g>',150,120],
fluid:['Edema',drop(50,39,1.2,'wat')+drop(80,53,.47,'wat'),76,62],
mass:['Mass',cells([[46,38,25],[66,34,16],[60,52,16],[30,49,13],[41,28,14],[49,45,14]],'purple'),105,84],
stone:['Calculus',cells([[35,48,18],[62,42,19],[43,27,14],[61,57,9],[48,40,11]],'gold'),69,55],
stent:['Stent',`<rect x="4" y="21" width="92" height="38" rx="6" fill="#7698b3" opacity=".3"/><g stroke="#bddeee" stroke-width="2.8" fill="none"><rect x="4" y="21" width="92" height="38" rx="5"/>${[4,22,40,58,76].map(x=>`<path d="M${x} 21l18 38m0-38-18 38"/>`).join('')}</g>`,142,74]
}

const tissue={
cyst:['Cyst',`<circle cx="50" cy="40" r="32" fill="url(#wat)" fill-opacity=".65" stroke="#a6e4ff" stroke-width="4"/><path d="M27 37Q33 15 55 17" stroke="white" stroke-width="5" stroke-linecap="round" fill="none" opacity=".8"/>`,91,75],
abscess:['Abscess',`<path fill="#cf4d58" stroke="#ff9d83" stroke-width="4" d="M17 30Q19 13 40 15T72 16T84 48T56 68T16 54Z"/><path d="M29 31Q31 20 46 24T68 23T75 47T50 60T24 49Z" fill="url(#gold)"/>${cells([[37,37,6],[60,33,5],[51,48,7]],'gold')}`,110,88],
ulcer:['Ulcer',`<ellipse cx="50" cy="40" rx="41" ry="27" fill="url(#wall)" stroke="#ffb9aa" stroke-width="3"/><ellipse cx="50" cy="40" rx="29" ry="18" fill="#942940" stroke="#f58860" stroke-width="4"/><ellipse cx="50" cy="38" rx="18" ry="11" fill="#542033"/>`,101,80],
fibrosis:['Fibrosis',`<g fill="none" stroke-linecap="round">${['#f0b494','#fff4dc','#edd0b7'].map((c,j)=>Array.from({length:4},(_,i)=>`<path stroke="${c}" stroke-width="3.5" d="M${9+j*8} ${14+i*13}q20 ${-16+j*11} 39 ${i*5-3}t30 -4" transform="rotate(${j*33-38} 50 40)"/>`).join('')).join('')}</g>`,134,104],
fracture:['Fracture',`<path d="M12 6 48 34 28 36 61 53 49 57 88 76 64 53 74 47 47 37 63 30Z" fill="#542b38" stroke="#ffe5bf" stroke-width="2.5"/><path d="M59 51L72 22 90 17" fill="none" stroke="#562536" stroke-width="3"/>`,101,85],
necrosis:['Necrosis',`<path d="M19 21Q31 11 52 11L85 17 73 39 83 51 59 71 27 64 11 46 25 36Z" fill="#49233d" stroke="#cc8296" stroke-width="3"/><path d="M22 28 48 16 74 23 50 33 71 42 49 57 27 51 41 32Z" fill="#1c1523"/>`,105,85],
opacity:['Opacity',`<g fill="#d9e5ef" opacity=".72">${[[29,38,20],[39,31,20],[61,34,22],[75,40,14],[52,50,20],[26,49,14]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`,142,113],
perforation:['Perforation',`<ellipse cx="50" cy="40" rx="37" ry="28" fill="#8a2739" stroke="#faa399" stroke-width="4"/><path d="M55 18 68 28 80 36 68 46 66 57 39 61 30 47 20 34 36 33 42 20Z" fill="#1c141d"/>`,88,70],
effusion:['Effusion',`<path d="M5 37 Q22 19 45 36T95 34Q89 72 50 72T5 37Z" stroke="#9de4ff" fill="url(#wat)" fill-opacity=".8" stroke-width="2.5"/><path d="M24 43Q43 57 68 51" stroke="#c1f6ff" stroke-width="3" fill="none"/>`,171,98],
calcification:['Calcium',`<g fill="#fff4dc" stroke="#d7b899" stroke-width="1.9">${[[30,49,12],[46,23,10],[57,50,14],[73,28,8],[45,61,7],[76,54,6],[24,23,6]].map(([x,y,r])=>`<path d="M${x-r} ${y-r*.65}l${r} ${-r*.35} ${r} ${r} ${-r*.8} ${r} ${-r} ${-r*.2}Z"/>`).join('')}</g>`,91,74],
suture:['Suture',`<path d="M6 40q22-7 45 0t43 0" fill="none" stroke="#a74355" stroke-width="9"/><g stroke="#9bc5d6" stroke-width="4" stroke-linecap="round">${[12,27,42,57,72,87].map(x=>`<path d="M${x-4} 25l8 30"/>`).join('')}</g>`,145,85],
signal:['Impulse',`<path d="M62 4 18 47H46L38 76 82 32H54Z" fill="url(#gold)" stroke="#ffe7a0" stroke-width="3"/>`,75,75]
}
Object.assign(symbols,tissue)


const warp=o=>['narrow','dilate'].includes(o?.type)
function symbolsUI(){
 const prefs={
  bone:'fracture inflame fluid fibrosis effusion mass cyst necrosis calcification',
  lung:'narrow dilate inflame opacity effusion fluid fibrosis mass abscess block flow',
  gut:'ulcer perforation bleed inflame block stone mass abscess fibrosis',
  renal:'stone dilate block cyst mass inflame abscess fibrosis flow',
  skin:'ulcer abscess cyst inflame mass fibrosis necrosis bleed suture',
  brain:'bleed block flow mass fluid signal plaque thrombus aneurysm',
  eye:'inflame fluid bleed opacity rupture mass block',
  endo:'mass cyst calcification inflame signal',
  uterus:'cyst mass bleed inflame block rupture abscess',
  male:'mass cyst inflame block flow',
  preg:'bleed rupture flow block suture',
  shield:'inflame abscess mass signal',
  blood:'bleed thrombus flow mass inflame'
 }
 const order=[...new Set([...(prefs[map?.icon]||'').split(' ').filter(Boolean),...Object.keys(symbols)])]
 
 $('modifiers').innerHTML=`<div class="modhead"><h2>Modifiers</h2>${btn('modhelp','info','Using modifiers')}</div><div class="hint">Drag onto the map or click to place</div><div id="palette">${order.map((k,i)=>{const v=symbols[k];return `<button draggable="true" data-mod="${k}" data-act="mod:${k}" title="${v[0]}${warp({type:k})?' · reshape the anatomy':''}"><svg viewBox="0 0 100 80" color="#68dadd" aria-hidden="true">${v[4]||v[1]}</svg><span>${v[0]}</span></button>`}).join('')}</div>`
}



const board=$('board'),pop=$('pop'),dialog=$('dialog'),ns='http://www.w3.org/2000/svg'
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a)),uid=()=>Math.random().toString(36).slice(2,11)
const colors=['#69e5ca','#ff807b','#ffcc61','#78bafa','#c79afa','#ffa663','#f2f5fd','#ff77b2','#243147']
const tops=['Normal','Progression','Complications','Treatment']
const builtin=systems.flatMap(g=>g.maps.map(m=>({...m,group:g.name,icon:g.icon})))
const fresh=()=>({version:1,current:'heart-0',boards:{},custom:[],images:{}})
const layer=(id='base',name='Map annotations',extra={})=>({id,name,hidden:false,note:'',color:colors[0],seq:normalizeRecord(null,[]),...extra})
const blank=()=>({stage:2,stages:[...tops],active:'base',solo:'',layers:[layer()]})
let data=fresh(),map,m,record,opened='heart',zoom=1,panX=0,panY=0,fitScale=1,undo=[],redo=[],copy=[],ready=false
let tool='select',ink=colors[0],size=4,selection=[],showLabels=true,mode='',drag=null,playing=null,noteId='',space=false
let messageTimer,db,rev=0,batch='',lastEdit=0
const MIN_ZOOM=.025,MAX_ZOOM=6,STORE_KEY='medmap.v1.'+location.pathname
const allMaps=()=>[...builtin,...data.custom], findMap=id=>allMaps().find(x=>x.id===id)
const currentLayer=()=>m.layers.find(l=>l.id===m.active)||m.layers[0],getLayer=id=>m.layers.find(l=>l.id===id)
const activeLayers=()=>m.layers.filter(l=>!l.hidden&&(!m.solo||l.id===m.solo))
function items(l,edit=false){
 const s=l.seq
 if(edit){record=s;initializeThroughStep(m.stage)}
 let i=m.stage-1;while(i>0&&!s.initialized[i])i--
 return s.steps[i]
}
const annotations=()=>activeLayers().flatMap(l=>items(l).map(o=>({o,l})))
const allItems=()=>[...(m.figures||[]).map(o=>({o,l:null})),...annotations()]
const selected=()=>allItems().filter(({o})=>selection.includes(o.id))
const one=()=>selected()[0]?.o
const byId=id=>allItems().find(({o})=>o.id===id)
const writable=()=>{for(const l of new Set(selected().map(e=>e.l).filter(Boolean)))items(l,true);return selected().map(e=>e.o)}
const emptyView=()=>{finishWriting();noteId='';$('pinNote').hidden=true;pop.hidden=true;selection=[];mode='';tool='select';$('options').hidden=true;drag=null}
function toast(t,ms=2850){clearTimeout(messageTimer);$('notice').textContent=t;messageTimer=setTimeout(()=>$('notice').textContent='',ms)}
function status(txt,ok=true){$('save').innerHTML=`${icon(ok?'check':'info',15)}${esc(txt)}`;$('save').title=ok?'Stored in this browser. Use Export for a portable backup.':txt}
function openDB(){return new Promise(resolve=>{
 try{const req=indexedDB.open('MedMap-Offline',1);req.onupgradeneeded=()=>req.result.createObjectStore('documents')
 req.onerror=req.onblocked=()=>resolve(null);req.onsuccess=()=>resolve(req.result)}catch(e){resolve(null)}
})}
async function restore(){
 db=await openDB()
 let saved=null
 try{if(db)saved=await new Promise(r=>{const req=db.transaction('documents').objectStore('documents').get(STORE_KEY);req.onsuccess=()=>r(req.result);req.onerror=()=>r(null)})}catch{}
 try{const local=JSON.parse(localStorage.getItem(STORE_KEY));if(local&&(!saved||local.time>saved.time))saved=local}catch{}
 if(saved?.version===1)data=saved
 ready=true;openMap(findMap(data.current)?data.current:'heart-0')
}
function save(){
 if(!ready)return
 data.time=Date.now();const version=++rev
 const fallback=()=>{if(version!==rev)return
  try{localStorage.setItem(STORE_KEY,JSON.stringify(data));status('Saved locally')}
  catch{status('Export to keep edits',false);toast('Browser storage is unavailable. Export a backup before closing.',6000)}}
 if(!db)return fallback()
 try{const tx=db.transaction('documents','readwrite');tx.objectStore('documents').put(data,STORE_KEY)
 tx.oncomplete=()=>{if(rev===version)status('Saved locally')}
 tx.onabort=fallback
 }catch{fallback()}
}
function updateUndo(){qa('[data-act="undo"]')[0].disabled=!undo.length;qa('[data-act="redo"]')[0].disabled=!redo.length}
function before(key='',snapshot=null){
 if(!key||batch!==key||Date.now()-lastEdit>750){undo.push(snapshot??JSON.stringify(m));if(undo.length>80)undo.shift()}
 batch=key;lastEdit=Date.now();redo=[];updateUndo()
}
function historyApply(from,to){
 if(!from.length)return
 stop();emptyView();batch='';to.push(JSON.stringify(m));m=data.boards[map.id]=JSON.parse(from.pop());refresh();save()
}
function undoBoard(){historyApply(undo,redo)}
function redoBoard(){historyApply(redo,undo)}
function closeSide(){document.body.classList.remove('showLeft','showRight')}
function openMap(id,focusId,keepView=false){
 const next=findMap(id);if(!next)return
 stop();emptyView();map=next;data.current=id;opened=map.icon;m=data.boards[id]??=blank()
 if(!keepView){ zoom=!map.card&&board.clientWidth<550&&board.clientHeight>520&&m.layers.length===1?1.40:1;panX=panY=0;}undo=[];redo=[];showLabels=true
 if(focusId&&getLayer(focusId)){m.active=focusId;getLayer(focusId).hidden=false;m.solo='';m.stage=2}
 $('search').value='';closeSide();$('trees').scrollTop=0
 updateTitle()
 symbolsUI();$('right').scrollTop=0;artReady=loadAnatomy();applyZoom();refresh();if(map.card&&!keepView)fitAll();save()
 const active=document.querySelector('.map.on');if(active)active.scrollIntoView({block:'nearest'})
 if(focusId)openNote(focusId)
}
function treeUI(){
 const q=$('search').value.toLowerCase().trim(),root=$('trees'),last=root.scrollTop
 const entry=(a,found=false)=>{
  const count=(data.boards[a.id]?.layers.length||1)-1,addable=hasArt(a)
  const detail=found?'<small>'+esc(a.group)+'</small>':count?'<small class="count">'+count+'</small>':''
  return '<div class="mapRow"><button class="'+(found?'found':'map')+(a.id===map.id?' on':'')+'" data-act="map:'+a.id+'" '+(addable?'draggable="true" data-source="'+a.id+'" ':'')+'title="'+esc(a.name+(addable?' · Drag to add to this canvas':''))+'"><span>'+esc(a.name)+'</span>'+detail+'</button>'+
   (addable?btn('insert:'+a.id,'plus','Add '+a.name+' to this canvas','insertMap'):'')+'</div>'
 }
 if(q){root.innerHTML=allMaps().flatMap(a=>{
 const hit=(a.name+' '+a.group+' '+a.view).toLowerCase().includes(q)
 const found=(data.boards[a.id]?.layers||[]).slice(1).filter(l=>(l.name+' '+l.note).toLowerCase().includes(q))
 return [...(hit?[entry(a,true)]:[]),...found.map(l=>`<button class="found" data-act="map:${a.id}:${l.id}">${esc(l.name)}<small>${esc(a.name)} · Pathology</small></button>`)]
 }).join('')||'<p class="hint" style="padding:10px">No matching maps or notes.</p>';return}
 const cards=data.custom.filter(c=>c.card),custom=data.custom.filter(c=>!c.card)
 const groups=[{name:'Multiselect',icon:'grid',maps:cards},...systems,...(custom.length?[{name:'Custom maps',icon:'image',maps:custom}]:[])]
 root.innerHTML=groups.map(g=>`<button class="sys ${g.icon===map.icon?'active':''}" data-act="group:${g.icon}" aria-expanded="${g.icon===opened}">${icon(g.icon)}${esc(g.name)}${g.icon==="grid"?`<small class="count">${cards.length}</small>`:""}${icon(opened===g.icon?'down':'next',14)}</button>${g.icon===opened?`<div class="branch">${g.maps.map(a=>entry(a)).join('')||'<button class="map" data-act="newCard">+ New card</button>'}</div>`:''}`).join('')
 root.scrollTop=last
}
function layersUI(){
 const list=m.layers.slice(1),old=document.querySelector('.layerlist')?.scrollTop||0
 $('layers').innerHTML=`<h2>${icon('layers')}Pathologies <span class="count">${list.length}</span><span class="spacer"></span>${list.length?btn('visibility',list.some(l=>l.hidden)?'off':'eye','Show or hide all pathologies'):''}</h2><button id="newLayer" data-act="add" class="primary">${icon('plus',16)}Add pathology</button>`+
 (list.length?`<div class="layerlist">${m.layers.map(l=>`<div class="layer ${m.active===l.id?'active':''} ${l.hidden||m.solo&&l.id!==m.solo?'faded':''}">
 <button class="name" data-act="choose:${l.id}" title="${esc(l.name)}">${l.id==='base'?icon('pen',14):`<span class="spot" style="background:${l.color}"></span>`}<span class="cut">${!showLabels&&l.id!=='base'?'Hidden label':esc(l.name)}</span></button>
 ${btn('visible:'+l.id,l.hidden?'off':'eye',l.hidden?'Show layer':'Hide layer')}${l.id!=='base'?btn('solo:'+l.id,'target',m.solo===l.id?'Return to all layers':'Open disease board',m.solo===l.id?'on':'')+btn('layerMenu:'+l.id,'dots','Pathology options'):btn('clear','eraser','Clear map annotations on this step')}</div>`).join('')}</div>`:
 `<div class="empty">${icon('layers',28)}<strong>No pathologies yet</strong><p class="hint">${map.card?'Use Add pathology, then tap a figure to pin a finding.':'Click the anatomy to pin your first pathology and add a note.'}</p></div>`)
 if(list.length)document.querySelector('.layerlist').scrollTop=old
 $('chip').innerHTML=m.solo?`<button data-act="all">${icon('layers',14)}All layers<span> / </span><span class="cut">${esc(getLayer(m.solo).name)}</span>${icon('close',14)}</button>`:''
}
function choose(id,show=false){
 const l=getLayer(id);if(!l)return
 emptyView();l.hidden=false;m.active=id;if(m.solo&&m.solo!==id)m.solo=''
 if(l.id!=='base'&&m.stage===1)m.stage=2
 refresh();save();if(show&&l.id!=='base')openNote(id)
}
function solo(id){
 stop();emptyView()
 m.solo=m.solo===id?'':id
 if(m.solo){getLayer(id).hidden=false;m.active=id}
 refresh();save()
}
function seqUI(){
 $('sequence').innerHTML=`${btn('play',playing?'pause':'play',playing?'Pause sequence':'Play sequence','play')}<div class="seqsteps">${m.stages.map((s,i)=>`<button class="${m.stage===i+1?'on':''}" data-act="step:${i+1}" title="${esc(s)}"><b>${i+1}</b>${esc(s)}</button>`).join('')}</div>${btn('stages','dots','Edit sequence')}`
 document.querySelector('.seqsteps .on')?.scrollIntoView({block:'nearest',inline:'nearest'})
}
function stop(){if(playing){clearInterval(playing);playing=null;seqUI()}}
function switchStep(n,play=false){
 if(!play)stop();emptyView();m.stage=clamp(n,1,m.stages.length);refresh();save()
}
function togglePlay(){
 if(playing)return stop()
 playing=setInterval(()=>{if(m.stage===m.stages.length)return stop();switchStep(m.stage+1,true)},2150)
 switchStep(1,true)
}
const toolsList=[['select','Select (V)'],['hand','Pan (H or Space)'],null,['pen','Pen (P)'],['highlight','Highlighter (B)'],['eraser','Eraser (E)'],null,['arrow','Arrow (A)'],['shapes','Shapes and line (S)'],['text','Text (T)'],['number','Number marker (N)'],['image','Insert image (I)'],null,['color','Drawing color and stroke width']]
const shapes=['rect','circle','triangle','diamond','line']
function toolUI(){
 $('tools').innerHTML=toolsList.map(t=>!t?'<div class="sep"></div>':t[0]==='color'?`<button title="${t[1]}" data-act="color"><span class="dot" style="background:${ink}"></span></button>`:btn('tool:'+t[0],t[0]==='shapes'&&shapes.includes(tool)?tool:t[0],t[1],(tool===t[0]||t[0]==='shapes'&&shapes.includes(tool)?'on ':'')+(t[0]==='shapes'?'corner':''))).join('')
 const moreTool=shapes.includes(tool)||['hand','number'].includes(tool)
 $('tools').insertAdjacentHTML('beforeend',btn('moreTools',moreTool?tool:'dots','More drawing tools',moreTool?'on corner':''))
 const cancel=!!mode||Object.hasOwn(symbols,tool)
 $('quickAdd').dataset.act=cancel?'dismiss':'quickAdd'
 $('quickAdd').innerHTML=cancel?icon('close',17)+'Cancel':icon('plus',17)+'Pathology'
 $('quickAdd').classList.toggle('secondary',cancel)
 board.classList.toggle('paint',tool!=='select'&&tool!=='eraser'||!!mode)
 board.style.cursor=space||tool==='hand'?'grab':tool==='text'?'text':tool==='select'&&!mode?'default':'crosshair'
 qa('[data-mod]').forEach(el=>el.classList.toggle('on',tool===el.dataset.mod))
 let r=qa('[data-act="recall"]')[0];r.classList.toggle('on',!showLabels);r.innerHTML=icon(showLabels?'eye':'off');r.title=showLabels?'Hide labels for recall':'Show labels';r.setAttribute('aria-label',r.title)
}
function refresh(){updateTitle();treeUI();layersUI();seqUI();toolUI();render();inspector();updateUndo()}
function commit(){refresh();save()}



const baseCanvas=$('anatomy'),ctx=baseCanvas.getContext('2d',{willReadFrequently:true})
const W=1100,H=900,R=1.8,mid={x:550,y:450}
let art=null,inkBounds=null,artID='',lastWarp='',frame=0,artReady
const num=n=>Math.round(n*100)/100
const rad=d=>d*Math.PI/180
const touchLayout=matchMedia('(pointer:coarse), (max-width:580px)')
let lastControlScale=0
function labelScale(){
 return touchLayout.matches?clamp(12/(19*zoom*fitScale),1,2.25):1
}
function applyZoom(){
 fitScale=Math.max(.04,Math.min(board.clientWidth/W,board.clientHeight/H))
 baseCanvas.style.transform=$('world').style.transform=`translate(${panX}px,${panY}px) scale(${zoom*fitScale})`
 $('figures').style.setProperty('--camera',baseCanvas.style.transform)
 if(draft)previewWriting()
 $('zoomText').textContent=Math.round(zoom*100)+'%'
 if(m&&lastControlScale!==fitScale*zoom){
  lastControlScale=fitScale*zoom
  positionInspector()
  if(m.layers.length>1)renderPins()
  if(selection.length)$('handles').innerHTML=selected().map(e=>marks(e.o)).join('')
 }
 moveNote();moveWriter()
}
function worldPoint(e){
 const r=board.getBoundingClientRect()
 return {x:num(550+(e.clientX-r.left-r.width/2-panX)/(fitScale*zoom)),y:num(450+(e.clientY-r.top-r.height/2-panY)/(fitScale*zoom))}
}
function zoomBy(f){const r=board.getBoundingClientRect();setZoomAt(zoom*f,r.left+r.width/2,r.top+r.height/2)}
function bounds(){
 let l=0,t=0,r=W,b=H
 function cover(x,y,w,h){l=Math.min(l,x-w);r=Math.max(r,x+w);t=Math.min(t,y-h);b=Math.max(b,y+h)}
 for(const {o} of allItems()){
  const c=Math.abs(Math.cos(rad(o.rotate))),s=Math.abs(Math.sin(rad(o.rotate))),pad=Math.max(14,o.size||0)
  cover(o.x,o.y,(c*o.w+s*o.h)/2+pad,(s*o.w+c*o.h)/2+pad)
 }
 if(m.stage!==1)for(const a of activeLayers()){if(a.id!=='base'){cover(a.x,a.y,16,16);if(showLabels)cover(a.lx,a.ly,labelWidth(a)/2+18,labelHeight(a)/2+8)}}
 return{l,t,r,b}
}
function fitAll(){
 const {l,t,r,b}=bounds()
 zoom=clamp(Math.min((board.clientWidth-(innerWidth<=580?28:125))/(r-l),Math.max(60,board.clientHeight-(innerWidth<=580?225:150))/(b-t))/fitScale,MIN_ZOOM,MAX_ZOOM)
 panX=(550-(r+l)/2)*zoom*fitScale;panY=(450-(b+t)/2)*zoom*fitScale+(innerWidth<=580?-26:4);applyZoom()
}
async function loadArt(desc){
 let url=assets[desc.key]||data.images[desc.img],ratio
 if(!url)return null
 if(url.startsWith('gz')){
  const arr=Uint8Array.from(atob(url.slice(2)),x=>x.charCodeAt(0))
  const blob=new Blob([arr]).stream().pipeThrough(new DecompressionStream('gzip'))
  const xml=await new Response(blob).text()
  const view=xml.match(/viewBox\s*=\s*"([^"]+)"/i)?.[1].trim().split(/[ ,]+/).map(Number)
  if(view?.length===4)ratio=view[2]/view[3]
  url=URL.createObjectURL(new Blob([xml],{type:'image/svg+xml'}))
 }
 const im=new Image()
 try{im.src=url;await im.decode();return{img:im,ratio:ratio||im.naturalWidth/im.naturalHeight}}
 finally{if(url.startsWith('blob:'))URL.revokeObjectURL(url)}
}
async function loadAnatomy(){
 let key=artID=uid();art=null;inkBounds=null;lastWarp='';ctx.clearRect(0,0,1980,1620)
 baseCanvas.style.mixBlendMode=map.key.startsWith('Heart_')?'screen':'normal'
 try{
 const res=await artwork(map);if(key!==artID||!res)return
 const {img,ratio}=res
 const h=Math.min(map.key.startsWith('Heart_')?694:666,780/ratio),w=h*ratio
 inkBounds={x:550-w/2,y:450-h/2,w,h}
 art=img;lastWarp='';paintAnatomy()
 }catch(err){console.error(err);toast('This illustration needs a current browser with gzip support.',6000)}
}
function paintAnatomy(){
 const edits=annotations().map(e=>e.o).filter(warp)
 if(map.card){paintFigures(edits);return}
 if(!art)return
 const sig=JSON.stringify(edits);if(lastWarp===sig)return;lastWarp=sig
 const {x,y,w,h}=inkBounds
 ctx.clearRect(0,0,1980,1620);ctx.drawImage(art,x*R,y*R,w*R,h*R)
 distort(ctx,edits,R)
}
function distort(ctx,edits,R){
 // A local inverse displacement along the cross-vessel axis. A smooth falloff
 // at each edge makes the affected patch join the unmodified artwork.
 for(const o of edits){
  const extent=Math.ceil(Math.hypot(o.w,o.h)*R/2)+3
  const x0=Math.max(0,Math.floor(o.x*R-extent)),y0=Math.max(0,Math.floor(o.y*R-extent))
  const width=Math.min(ctx.canvas.width-x0,extent*2),height=Math.min(ctx.canvas.height-y0,extent*2)
  if(width<2||height<2)continue
  const src=ctx.getImageData(x0,y0,width,height),dst=new ImageData(new Uint8ClampedArray(src.data),width,height)
  const c=Math.cos(rad(o.rotate)),s=Math.sin(rad(o.rotate)),amp=o.strength/100*(o.type==='dilate'?-.94:1.45)*o.opacity
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const dx=x0+i-o.x*R,dy=y0+j-o.y*R,u=dx*c+dy*s,v=-dx*s+dy*c
   const q=(2*u/(o.w*R))**2+(2*v/(o.h*R))**2
   if(q>=1)continue
   const d=amp*u*(1-q)**2
   const a=clamp(i+d*c,0,width-1.001),b=clamp(j+d*s,0,height-1.001),ix=Math.floor(a),iy=Math.floor(b)
   const k=4*(iy*width+ix),tx=a-ix,ty=b-iy
   for(let z=0;z<4;z++){const f=k+z,g=f+width*4;dst.data[4*(j*width+i)+z]=(1-ty)*((1-tx)*src.data[f]+tx*src.data[f+4])+ty*((1-tx)*src.data[g]+tx*src.data[g+4])}
  }
  ctx.putImageData(dst,x0,y0)
 }
}
function objTransform(o){return `translate(${o.x} ${o.y}) rotate(${o.rotate})`}
function renderItem(o,out=false){
 const {type:t,w,h,color:c}=o,a=w/2,b=h/2,d=o.size||4
 const line=`stroke="${c}" stroke-width="${d}" stroke-linecap="round" stroke-linejoin="round" fill="none"`
 let inner=''
 if(warp(o)){
  if(out)return ''
  inner=`<ellipse rx="${a}" ry="${b}" fill="transparent"/>`
 }else if(symbols[t]){
  inner=`<g transform="translate(${-a} ${-b}) scale(${w/100} ${h/80})" color="${c}" style="--speed:${1.4/(o.speed||1)}s;--motion:${o.speed===0?'paused':'running'}"><rect fill="transparent" width="100" height="80"/>${symbols[t][1]}</g>`
 }else if(t==='text'){
  inner=textMarkup(o)
 }else if(t==='number'){
  inner=`<circle r="${a}" fill="${c}" stroke="#fff" stroke-width="2"/><text font-family="Arial,sans-serif" text-anchor="middle" font-weight="bold" y="${h*.17}" font-size="${w*.48}" fill="#141922">${esc(o.text)}</text>`
 }else if(t==='image'){
  inner=`<image x="${-a}" y="${-b}" width="${w}" height="${h}" href="${data.images[o.src]||''}"/>`
 }else if(['pen','highlight','line','arrow'].includes(t)){
  const p=o.points.map(i=>({x:i.x*w,y:i.y*h}))
  const arr=t==='arrow'&&penArrowGeometry(p,Math.max(16,d*4.1),Math.max(8,d*2.25))
  const str=arr=>arr.map(pt=>num(pt.x)+','+num(pt.y)).join(' ')
  inner=`<polyline points="${str(p)}" stroke-width="${Math.max(18,d)}" stroke="transparent" fill="none"/><polyline points="${str(arr?arr.shaftPoints:p)}" ${line} ${o.dash?'stroke-dasharray="12 10"':''}/>`+(arr?`<path d="${arr.headD}" fill="${c}"/>`:'')
 }else{
  let shape=t==='circle'?`ellipse rx="${a}" ry="${b}"`:t==='rect'?`rect x="${-a}" y="${-b}" width="${w}" height="${h}" rx="4"`:t==='triangle'?`path d="M0 ${-b}L${a} ${b}H${-a}Z"`:`path d="M0 ${-b}L${a} 0 0 ${b} ${-a} 0Z"`
  inner=`<${shape} stroke="${c}" stroke-width="${d}" fill="${c}" fill-opacity="${o.fill||0}" stroke-linejoin="round"/>`
 }
 return `<g data-obj="${o.id}" transform="${objTransform(o)}" opacity="${o.opacity}">${inner}</g>`
}
const measure=document.createElement('canvas').getContext('2d')
function labelWidth(l){measure.font=fontCSS(l);return clamp(Math.ceil(measure.measureText(l.name).width)+36,75,560)}
function labelHeight(l){return Math.max(40,(l.font||19)*1.35+18)}
function pin(l,exporting=false){
 const w=labelWidth(l),c=l.color,y=l.ly,z=showLabels
 const k=exporting?1:labelScale(),half=w*k/2+15
 const x=k>1&&l.lx>=w/2&&l.lx<=W-w/2?clamp(l.lx,half,W-half):l.lx
 const target=!exporting&&touchLayout.matches?Math.max(12,Math.min(54,16/(zoom*fitScale))):12
 const name=l.name,h=labelHeight(l),font=l.font||19
 return `<g data-pin="${l.id}">${z?`<path d="M${l.x} ${l.y}L${x} ${y}" stroke="${c}" opacity=".9" stroke-width="2.4" fill="none"/>`:''}
 <circle data-anchor="1" cx="${l.x}" cy="${l.y}" r="${target}" fill="transparent"/><circle data-anchor="1" cx="${l.x}" cy="${l.y}" r="${12*k}" fill="${c}" stroke="#10171d" stroke-width="3"/><circle data-anchor="1" cx="${l.x}" cy="${l.y}" r="${4*k}" fill="#11171d"/>
 ${z?`<g transform="translate(${x} ${y}) scale(${k})"><rect x="${-w/2}" y="${-h/2}" width="${w}" height="${h}" rx="11" fill="#171f28" stroke="${c}" stroke-width="${!exporting&&m.active===l.id?2.8:1.6}"/><text y="${font*.35}" ${fontAttrs(l)} text-anchor="middle" fill="${c}" ${w>=560?'textLength="524" lengthAdjust="spacingAndGlyphs"':''}>${esc(name)}</text></g>`:''}</g>`
}
function marks(o){
 const a=o.w/2+6,b=o.h/2+6,r=touchLayout.matches?clamp(7/(zoom*fitScale),2,24):clamp(5/(zoom*fitScale),3,16)
 return `<g transform="${objTransform(o)}" fill="none" stroke="#6df4d5" stroke-width="${r*.34}" pointer-events="none">
 <rect x="${-a}" y="${-b}" width="${a*2}" height="${b*2}" stroke-dasharray="${r*1.4} ${r*.65}"/>
 ${warp(o)?`<ellipse rx="${a-6}" ry="${b-6}" stroke="#fff" stroke-opacity=".7" stroke-dasharray="5 5"/><path d="M0 ${6-b}V${b-6}M-6 0H6"/>`:''}
 <path d="M0 ${-b}v${-4*r}"/>
 <circle data-handle="rotate" data-id="${o.id}" cy="${-b-r*4}" r="${r*1.28}" fill="#15353a" style="cursor:crosshair"/>
 <circle data-handle="resize" data-id="${o.id}" cx="${a}" cy="${b}" r="${r*1.4}" fill="#e0fff9" style="cursor:nwse-resize"/></g>`
}
function pinMarkup(exporting=false){
 return m.stage===1?'':activeLayers().filter(l=>l.id!=='base').map(l=>pin(l,exporting)).join('')
}
function renderPins(){$('labels').innerHTML=pinMarkup()}
function render(){
 syncFigures()
 const objects=annotations().map(e=>e.o)
 $('objects').innerHTML=objects.map(o=>renderItem(o)).join('')
 renderPins()
 $('handles').innerHTML=selected().map(e=>marks(e.o)).join('')
 cancelAnimationFrame(frame);frame=requestAnimationFrame(paintAnatomy)
 moveNote()
}
function download(blob,filename){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}




const inputTag=(el)=>['INPUT','TEXTAREA','SELECT'].includes(el?.tagName)
const swatches=(target,value)=>`<div class="swatches">${colors.map(c=>`<button class="${value===c?'picked':''}" type="button" title="${c}" data-act="swatch:${target}:${c}" style="background:${c}"></button>`).join('')}<input type="color" id="${target}" title="Custom color" aria-label="Custom color" value="${value}"></div>`
function showPop(at,html){
 pop.innerHTML=html;pop.hidden=false;const r=at.getBoundingClientRect(),w=pop.offsetWidth,h=pop.offsetHeight
 pop.style.left=clamp(r.left+w>innerWidth-10?r.right-w:r.left,8,innerWidth-w-8)+'px'
 pop.style.top=clamp(r.bottom+h+10>innerHeight?r.top-h-7:r.bottom+7,8,innerHeight-h-8)+'px'
}
const menuBtn=(a,i,t)=>`<button data-act="${a}">${icon(i,16)}<span class="cut">${esc(t)}</span></button>`
function modal(title,body,label,fn,del=false){
 stop();pop.hidden=true
 dialog.innerHTML=`<form id="form"><div class="dhead"><h2>${esc(title)}</h2><button type="button" data-act="cancel" title="Close">${icon('close')}</button></div>${body}<div class="actions">${label?`<button type="button" data-act="cancel" class="secondary">Cancel</button>`:''}<button type="submit" class="${del?'danger':'primary'}">${label||'Done'}</button></div></form>`
 $('form').onsubmit=e=>{e.preventDefault();if(fn&&fn()===false)return;dialog.close()}
 if(!dialog.open)dialog.showModal()
 const first=dialog.querySelector('input:not([type="color"]),textarea');if(first)first.focus()
}
function confirmAction(title,text,label,fn){modal(title,`<p>${esc(text)}</p>`,label,fn,true)}
function addLayer(pt){
 stop();closeSide();emptyView();refresh()
 startWriting('pathology',pt,{name:'',note:'',color:colors[(m.layers.length-1)%8],font:19,bold:true})
}
function placeLayer(pt,info){
 before();emptyView();showLabels=true
 const k=labelScale(),w=labelWidth(info)*k/2,dir=pt.x<550?-1:1
 let lx=dir<0?Math.max(w+32,Math.min(208,pt.x-w-48)):Math.min(1068-w,Math.max(892,pt.x+w+48)),ly=clamp(pt.y-40,65,815)
 if(Math.abs(pt.x-lx)<w+12)lx=pt.x-dir*(w+115)
 for(let i=0;i<16&&m.layers.some(a=>Math.abs(a.lx-lx)<w+labelWidth(a)*k/2&&Math.abs(a.ly-ly)<54*k);i++)ly=(ly>820-58*k?79:ly+58*k)
 const worldHalf=board.clientWidth/(2*fitScale*zoom),cx=550-panX/(fitScale*zoom),cy=450-panY/(fitScale*zoom),worldHeight=board.clientHeight/(2*fitScale*zoom)
 if(worldHalf>w+52)lx=clamp(lx,cx-worldHalf+w+39,cx+worldHalf-w-24)
 ly=clamp(ly,cy-worldHeight+55,cy+worldHeight-55)
 if(Math.abs(pt.x-lx)<w+20&&Math.abs(pt.y-ly)<49*k)ly=pt.y+(pt.y>cy?-85:85)*k
 const l=layer(uid(),info.name,{...info,...pt,lx,ly,figureId:figureAt(pt)?.id})
 m.layers.push(l);m.active=l.id;m.solo='';if(m.stage===1)m.stage=2;commit()
 document.querySelector('.layerlist')?.scrollTo(0,1e4)
 toast('Drag the label or pin to move it. Tap the label for your note.')
}
function moveNote(){
 if(!noteId||$('pinNote').hidden)return
 const el=$('pinNote'),l=getLayer(noteId);if(!l)return
 const cx=board.clientWidth/2+panX+(l.lx-550)*zoom*fitScale,cy=board.clientHeight/2+panY+(l.ly-450)*zoom*fitScale
 el.style.left=clamp(cx-el.offsetWidth/2,9,board.clientWidth-el.offsetWidth-9)+'px'
 el.style.top=clamp(cy+el.offsetHeight+42<board.clientHeight?cy+34:cy-el.offsetHeight-36,8,board.clientHeight-el.offsetHeight-9)+'px'
}
function openNote(id){
 const l=getLayer(id);if(!l||id==='base')return
 stop();closeSide();selection=[];noteId=l.id;m.active=l.id;l.hidden=false;showLabels=true
 if(m.stage===1)m.stage=2
 if(m.solo!==id)m.solo=''
 const el=$('pinNote')
 el.innerHTML=`<div class="noteHead"><input type="color" title="Label color" data-field="color" value="${l.color}"><input maxlength="80" data-field="name" title="${esc(l.name)}" aria-label="Pathology name" value="${esc(l.name)}">${btn('dismiss','close','Close note')}</div>${fontControls(l,true)}<textarea rows="3" aria-label="Short pathology note" maxlength="2000" data-field="note" placeholder="Write a short note…">${esc(l.note)}</textarea><div class="flex">${btn('remove:'+id,'trash','Delete pathology')}<div class="spacer"></div><button class="short" data-act="solo:${id}">${icon('target',15)}${m.solo?'All layers':'Solo board'}</button><button class="short on" data-act="dismiss">Done</button></div>`
 el.hidden=false;refresh();moveNote();save()
}
$('pinNote').oninput=e=>{
 const key=e.target.dataset.field,l=getLayer(noteId)
 if(!l)return
 if(e.target.dataset.style){applyStyleInput(e.target,l,()=>before('note-'+l.id+e.target.dataset.style));render();save();return}
 if(!key)return
 before(noteId+key);l[key]=key==='name'?e.target.value.trim()||'Untitled':e.target.value
 if(key!=='note'){layersUI();treeUI();render()}save()
}
function range(key,title,v,min,max,step=1){return `<label class="opt">${title}<input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-prop="${key}" title="${title}"></label>`}
function inspector(){
 const el=$('options'),o=one();el.hidden=!o
 if(!o)return
 const single=selected().length===1,t=o.type
 let extras='',editable=!symbols[t]&&t!=='image'&&t!=='figure'||t==='flow'
 if(single){
 if(warp(o))extras=range('strength','Strength',o.strength,1,100)+range('w','Width',o.w,12,450)+range('h','Length',o.h,12,500)
 else if(t==='text')extras=btn('editText','pen','Edit text')+fontControls(o)
 else if(t==='figure')extras='<strong class="cut">'+esc(o.name)+'</strong>'+btn('addHere','pin','Pin a pathology on the map')+btn('selectFigures','layers','Select all figures')+btn('arrange','grid','Arrange figures')
 else if(t==='number')extras=btn('editText','pen','Edit number')
 else if(['line','arrow','pen','highlight',...shapes].includes(t))extras=range('size','Stroke',o.size,1,48)+(['line','arrow','pen'].includes(t)?`<button data-act="dashed" class="${o.dash?'on':''}" title="Dashed stroke">– –</button>`:t==='highlight'?'':range('fill','Fill',o.fill||0,0,1,.05))
 if(t==='flow')extras+=range('speed','Speed',o.speed??1,0,3,.1)+btn('reverse','undo','Reverse direction')
 if(editable)extras=`<input type="color" data-prop="color" title="Color" value="${o.color}">`+extras
 if(!warp(o))extras+=range('opacity','Opacity',o.opacity,.05,1,.05)
 }
 const owner=selected()[0].l
 if(!single)extras='<strong>Multiselect · '+selection.length+'</strong>'
 el.innerHTML=`<div class="bar">${single&&symbols[t]?`<strong>${symbols[t][0]}</strong>`:''}${extras}<i></i>${btn('turn','rotate','Rotate 15° (R)')}${btn('duplicate','copy','Duplicate (Ctrl D)')}${btn('delete','trash','Delete selection')}${btn('inspectMenu','dots','Layer and order')}${btn('dismiss','close','Deselect')}</div>`
 el.title=`Editing ${owner?.name||o.name}`
 positionInspector()
}
$('options').addEventListener('input',e=>{
 const el=e.target,key=el.dataset.prop||el.dataset.style;if(!key)return
 if(el.type==='number'&&!el.validity.valid||el.value==='')return
 before('prop'+key+selection[0]);const o=writable()[0]
 if(el.dataset.style)applyStyleInput(el,o)
 else o[key]=key==='color'?el.value:+el.value
 measureText(o);render();save()
})
function drawTool(t){
 stop();emptyView();tool=t;toolUI();render()
 if(symbols[t]){closeSide();toast(`Choose a spot to place ${symbols[t][0].toLowerCase()}.`)}
}
function newBoardItem(type,p,extra={}){
 return {id:uid(),type,x:p.x,y:p.y,w:96,h:74,rotate:0,color:ink,opacity:1,size,...extra}
}
function addObject(o){
 before();const l=currentLayer();l.hidden=false
 o.figureId=figureAt(o)?.id
 items(l,true).push(o);emptyView();selection=[o.id];commit()
}
function addModifier(k,p){
 toast('')
 const v=symbols[k],aorta=map.key==='aorta'
 addObject(newBoardItem(k,p,{w:v[2],h:v[3],strength:80,speed:1,rotate:!warp({type:k})&&aorta&&['aneurysm','dissection','block','flow','plaque','stent'].includes(k)?90:0}))
 if(warp({type:k}))toast('Center the oval on a vessel. Rotate its axis to follow the vessel.',3500)
}
function textBox(p,existing){
 stop();emptyView();refresh()
 const value=existing?clone(existing):newBoardItem('text',p,{font:26,text:'',bg:true,bold:false,align:'left',width:310})
 startWriting(value.type,value,value,existing?.id)
}
function addImage(file,p=mid,custom=''){
 const start=map.id
 fileToBoardImage(file,(src,n)=>{
 if(start!==map.id)return
 const k=uid(),img=new Image()
 img.onload=()=>{
 data.images[k]=src
 if(custom){newMap(custom,k);return}
 const f=Math.min(380/img.width,360/img.height)
 addObject(newBoardItem('image',p,{src:k,w:img.width*f,h:img.height*f}))
 }
 img.src=src
 })
}
function newMap(name,img=''){
 const id='user-'+uid()
 data.custom.push({id,name,key:'-',view:img?'Imported illustration':'Free board',group:'Custom maps',icon:'image',img,artist:''});openMap(id)
}
function customDialog(){
 closeSide()
 modal('Custom map',`<label for="userTitle">Map name</label><input class="formfield" id="userTitle" required maxlength="55" placeholder="Body part or topic"><label for="basePic">Optional background illustration</label><input type="file" class="formfield" id="basePic" accept="image/png,image/jpeg,image/gif,image/webp"><p class="hint">Leave the image empty for a blank whiteboard.</p>`,'Create map',()=>{
 const name=$('userTitle').value.trim();if(!name)return false
 const f=$('basePic').files[0];if(f)addImage(f,mid,name);else newMap(name)
 })
}
function deleteSelectedItems(){
 if(!selected().length)return
 before();if(m.figures)m.figures=m.figures.filter(o=>!selection.includes(o.id))
 for(const l of new Set(selected().map(a=>a.l).filter(Boolean))){items(l,true);l.seq.steps[m.stage-1]=items(l).filter(o=>!selection.includes(o.id))}
 emptyView();commit()
}
function copySelectedItems(){
 copy=selected().map(e=>clone(e.o));if(copy.length)toast(`Copied ${copy.length} object${copy.length>1?'s':''}`)
}
function pasteCopiedItems(){
 if(!copy.length)return
 if(!map.card&&copy.some(o=>o.type==='figure')){toast('Paste figures into a Multiselect card.');return}
 before();const l=currentLayer();l.hidden=false;const list=items(l,true)
 emptyView();for(const src of copy){
  const item=clone(src);item.id=uid();item.x+=25;item.y+=25
  if(item.type==='figure')m.figures.push(item)
  else{item.figureId=figureAt(item)?.id;list.push(item)}
  selection.push(item.id)
 }
 commit()
}
function changeOwner(id){
 if(!selection.length||!getLayer(id)||selected().some(e=>!e.l))return
 before();const s=selected()
 for(const l of new Set(s.map(e=>e.l))){items(l,true);l.seq.steps[m.stage-1]=items(l).filter(o=>!selection.includes(o.id))}
 const dest=getLayer(id);dest.hidden=false;m.active=id;m.solo=''
 items(dest,true).push(...s.map(e=>clone(e.o)));commit()
}
function changeOrder(front){
 before();for(const l of new Set(selected().map(e=>e.l))){
 const a=l?items(l,true):m.figures,b=a.filter(o=>selection.includes(o.id)),c=a.filter(o=>!selection.includes(o.id))
 const sorted=front?c.concat(b):b.concat(c);if(l)l.seq.steps[m.stage-1]=sorted;else m.figures=sorted}
 commit()
}
function setSelection(ids){
 selection=ids;noteId='';$('pinNote').hidden=true
 if(selected()[0]?.l)m.active=selected()[0].l.id
 layersUI();inspector();render()
}
function setSequence(){
 stop()
 modal('Edit sequence',`<p>The first step hides disease pins. Each untouched step inherits your previous work. Once edited, a step keeps its own version.</p><div id="stepList">${m.stages.map((s,i)=>`<label>Step ${i+1}</label><input class="formfield" maxlength="26" value="${esc(s)}" required>`).join('')}</div><button style="margin-top:12px" type="button" id="extraStep">${icon('plus',16)}Add step</button>`,'Save',()=>{
 before();m.stages=qa('input',$('stepList')).map((e,i)=>e.value.trim()||'Step '+(i+1));commit()
 })
 $('extraStep').disabled=m.stages.length>=STEP_COUNT
 $('extraStep').onclick=()=>{
 const n=qa('input',$('stepList')).length+1
 if(n>STEP_COUNT)return
 $('stepList').insertAdjacentHTML('beforeend',`<label>Step ${n}</label><input class="formfield" maxlength="26" value="Step ${n}" required>`)
 $('stepList').lastChild.select();$('extraStep').disabled=n>=STEP_COUNT
 }
}
function creditHTML(){
 return sources().map(a=>`<p><a href="${a.url}" target="_blank" rel="noopener">${esc(a.name)} · Original illustration</a><br>${esc(a.artist)} under <a href="https://creativecommons.org/licenses/by/${a.license}/" target="_blank" rel="noopener">CC BY ${a.license}</a>. Scaled and adapted for this canvas.</p>`).join('')||'<p>This is a personal board. Use illustrations you have permission to use.</p>'
}
function help(){
 modal('MedMap guide',`<p><b>Start with a body part.</b> Choose a system on the left. For aortic diseases, open Vascular → Aorta. Search also finds your own disease names and notes.</p>
 <p><b>Combine systems.</b> Drag illustrations from Anatomy or use +. The first addition copies this board into Multiselect. Name it with Save card. Select a figure to resize it, pin a finding, select all figures or arrange them. Move a figure to bring its attached markings along. Tap the card title to rename it.</p>
 <p><b>Type on the map.</b> Use Text, then tap the map. Enter finishes and Shift + Enter adds a line. Esc cancels an unfinished entry. Use Export → Copy page or Ctrl + Shift + C to paste the page into another app.</p>
 <p><b>Pin a disease.</b> Select the pointer and click the illustration, or use Add pathology. Drag the dot to move the pin and the label to arrange it. Click a label to read or change your note.</p>
 <p><b>Build the map.</b> New markings go on the highlighted layer. Use the target to isolate a disease, the eye to hide it, and the top eye to hide labels for recall. The three dots on a selection let you move it between layers.</p>
 <p><b>Show progression.</b> Add diseases on step 2. Step 1 hides pins. Each untouched step inherits from the previous one. Edits create a separate snapshot. Use the bottom menu to rename or add steps, up to ten.</p>
 <p><b>On a touchscreen</b>, spread two fingers to zoom in, pinch to zoom out, or slide both fingers to pan. You can do this with any tool active. Lift both fingers to resume editing. Tap the percentage to reset the view or the fit icon to see all annotations.</p>
 <p><b>On a phone</b>, use the top left button for anatomy and the top right button for layers and modifiers. Tap a modifier, then tap where you want it. The drawing toolbar has more tools under the three dots. Double-tap text to edit it.</p>
 <p><b>On desktop</b>, scroll to zoom. Hold Space and drag to pan. Double-click text to edit. Shift-click for multiple selection. Drag the top handle to rotate and the corner to resize. Use Delete, Ctrl Z, Ctrl C and Ctrl V. Press Esc to cancel or F for focus mode.</p>
 <p><b>Keep your work.</b> Edits save to this browser for this file location. Export a JSON backup before moving the file, switching browsers or clearing storage.</p>
 <details><summary>Illustrations and code credits</summary>${creditHTML()}<p>Individual credits appear below each illustration. Art from <a href="https://smart.servier.com/" target="_blank" rel="noopener">Servier Medical Art</a>, <a href="https://bioicons.com" target="_blank" rel="noopener">Bioicons</a> and Wikimedia Commons. Playbook tools adapted from your RivalsNotebook code. Inter is distributed under the SIL Open Font License 1.1.</p></details>`)
}



function startTool(t,el){
 if(t==='shapes'){showPop(el,shapes.map((s,i)=>menuBtn('tool:'+s,s,['Rectangle','Ellipse','Triangle','Diamond','Straight line'][i])).join(''));return}
 if(t==='image'){$('picture').click();return}
 drawTool(t)
}
function modifySelected(fn){if(!selected().length)return;before();const old=m.figures?.map(f=>({...f}));writable().forEach(fn);if(old)followFigures(old);commit()}
function toggleFocus(){
 closeSide();document.body.classList.toggle('focus')
 const f=document.body.classList.contains('focus')
 const b=document.querySelector('[data-act="focus"]');b.innerHTML=icon(f?'collapse':'expand');b.title=f?'Exit focus (F)':'Focus mode (F)'
}
function toggleSide(side){
 if(side==='Left'&&innerWidth<=1060||side==='Right'&&(innerWidth<=840||innerHeight<=540&&innerWidth<=1060)){
 document.body.classList.toggle('show'+side);document.body.classList.remove('show'+(side==='Left'?'Right':'Left'))
 }else document.body.classList.toggle('no'+side)
}
function browse(){
 document.body.classList.remove('focus','noLeft');if(innerWidth<=1060)document.body.classList.add('showLeft')
 $('search').focus();$('search').select()
}
function clicked(el){
 const [a,k,v]=el.dataset.act.split(':')
 pop.hidden=true
 if(draft&&!['finish','cancelWriting','more','less','reset','fit','focus','left','right','closeSide','group','browse','views','export','dismiss'].includes(a))finishWriting()
 if(!ready)return
 switch(a){
 case 'cancel':dialog.close();break
 case 'newCard':saveCard(true);break
 case 'saveCard':saveCard();break
 case 'copyCard':saveCard(false,true);break
 case 'insert':insertFigure(k);break
 case 'arrange':arrangeFigures();break
 case 'selectFigures':setSelection(m.figures.map(f=>f.id));break
 case 'addHere':emptyView();mode={pin:true};refresh();toast('Tap a figure to pin a finding.');break
 case 'finish':finishWriting(false,null,true);break
 case 'cancelWriting':finishWriting(true);break
 case 'left':toggleSide('Left');break
 case 'right':toggleSide('Right');break
 case 'closeSide':closeSide();break
 case 'browse':browse();break
 case 'group':opened=opened===k?'':k;treeUI();document.querySelector(`[data-act="group:${k}"]`)?.scrollIntoView({block:'nearest'});break
 case 'map':openMap(k,v);break
 case 'views':showPop(el,(map.card?menuBtn('saveCard','pen','Rename card')+menuBtn('copyCard','copy','Save a copy')+(m.figures.length?menuBtn('selectFigures','layers','Select all figures')+menuBtn('arrange','grid','Arrange figures'):'')+'<hr>':'')+`<div class="poptitle">${esc(map.group)}</div>`+allMaps().filter(d=>d.icon===map.icon).map(d=>menuBtn('map:'+d.id,d.id===map.id?'check':d.icon,d.name)).join('')+'<hr>'+menuBtn('browse','search','Search all maps')+(map.card||map.img||map.icon==='image'?menuBtn('deleteCustom','trash',map.card?'Delete card':'Delete custom map'):''));break
 case 'custom':customDialog();break
 case 'deleteCustom':confirmAction(map.card?'Delete this card?':'Delete this custom map?','Its pathologies and annotations will also be removed.','Delete',()=>{data.custom=data.custom.filter(a=>a.id!==map.id);delete data.boards[map.id];openMap('heart-0')});break
 case 'undo':undoBoard();break
 case 'redo':redoBoard();break
 case 'help':help();break
 case 'credit':modal('Illustration credit',creditHTML());break
 case 'export':showPop(el,exportMenu()+'<hr>'+menuBtn('json','download','Back up all maps (JSON)')+menuBtn('import','folder','Restore backup'));break
 case 'png':case 'jpeg':exportPage(a);break
 case 'copyPage':exportPage(k||'png',true);break
 case 'json':download(new Blob([JSON.stringify(data)],{type:'application/json'}),'MedMap-backup-'+new Date().toISOString().slice(0,10)+'.json');break
 case 'import':$('backup').click();break
 case 'focus':toggleFocus();break
 case 'recall':showLabels=!showLabels;emptyView();refresh();break
 case 'less':zoomBy(1/1.2);break
 case 'more':zoomBy(1.2);break
 case 'fit':fitAll();break
 case 'reset':zoom=1;panX=panY=0;applyZoom();break
 case 'moreTools':showPop(el,menuBtn('tool:hand','hand','Pan')+menuBtn('tool:number','number','Number marker')+menuBtn('tool:image','image','Insert image')+'<hr>'+shapes.map((s,i)=>menuBtn('tool:'+s,s,['Rectangle','Ellipse','Triangle','Diamond','Straight line'][i])).join(''));break
 case 'tool':if(k===tool&&k!=='select')drawTool('select');else startTool(k,el);break
 case 'color':showPop(el,`<div class="poptitle">Drawing style</div>${swatches('ink',ink)}${range('brush','Stroke width',size,1,20)}`);break
 case 'swatch':{
 const input=$(k);input.value=v;qa('button',input.parentNode).forEach(b=>b.classList.toggle('picked',b===el));if(k==='ink'){ink=v;toolUI()}break}
 case 'modhelp':modal('Using modifiers',`<p>Drag a modifier to the anatomy, or select a modifier and click its location. On a phone, tap a modifier, then tap the map.</p><p><b>Dilate and Narrow</b> reshape the underlying image. Center the dashed oval over the vessel and rotate the line to follow its axis. Adjust width, length and strength. The effect is local and can also change nearby structures.</p><p>Other modifiers are movable illustrations. Rotate a blood flow arrow, reverse its direction, or change its color. All effects are visual memory aids. They do not model physiology.</p>`);break
 case 'mod':drawTool(k);break
 case 'quickAdd':case 'add':addLayer();break
 case 'choose':choose(k,true);break
 case 'visible':{before();const l=getLayer(k);l.hidden=!l.hidden;if(m.solo&&m.solo!==k||l.hidden&&m.solo===k)m.solo=''
 if(l.hidden&&m.active===k)m.active=m.layers.find(x=>!x.hidden)?.id||'base';emptyView();commit();break}
 case 'visibility':{before();m.solo='';let hide=m.layers.slice(1).every(l=>!l.hidden);m.layers.slice(1).forEach(l=>l.hidden=hide);if(hide)m.active='base';emptyView();commit();break}
 case 'solo':solo(k);break
 case 'all':solo('');break
 case 'layerMenu':showPop(el,menuBtn('choose:'+k,'note','Edit name and note')+menuBtn('solo:'+k,'target',m.solo===k?'Show all layers':'Solo board')+menuBtn('clear:'+k,'eraser','Clear this step')+'<hr>'+menuBtn('remove:'+k,'trash','Delete pathology'));break
 case 'clear':{const l=getLayer(k||'base');confirmAction('Clear this step?',`Remove markings for ${l.name} at ${m.stages[m.stage-1]}? Later steps without their own edits will inherit this change.`,'Clear step',()=>{before();items(l,true).length=0;emptyView();commit()});break}
 case 'remove':{const l=getLayer(k);confirmAction('Remove pathology?',`This removes ${l.name}, its note and its markings from every step.`,'Remove',()=>{before();m.layers=m.layers.filter(x=>x!==l);m.solo='';m.active='base';emptyView();commit()});break}
 case 'dismiss':finishWriting(true);emptyView();toast('');refresh();break
 case 'turn':modifySelected(o=>o.rotate=(o.rotate+15)%360);break
 case 'reverse':modifySelected(o=>o.rotate=(o.rotate+180)%360);break
 case 'textBg':modifySelected(o=>o.bg=!o.bg);break
 case 'dashed':modifySelected(o=>o.dash=!o.dash);break
 case 'editText':textBox(null,one());break
 case 'duplicate':copySelectedItems();pasteCopiedItems();break
 case 'delete':deleteSelectedItems();break
 case 'inspectMenu':showPop(el,menuBtn('front','layers','Bring to front')+menuBtn('back','layers','Send to back')+(selected().some(e=>!e.l)?'':'<hr><div class="poptitle">Move to layer</div>'+m.layers.map(l=>menuBtn('move:'+l.id,l.id===m.active?'check':'layers',l.name)).join('')));break
 case 'front':case 'back':changeOrder(a==='front');break
 case 'move':changeOwner(k);break
 case 'step':switchStep(+k);break
 case 'play':togglePlay();break
 case 'stages':setSequence();break
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)clicked(b)})
document.addEventListener('pointerdown',e=>{
 if(!pop.contains(e.target))pop.hidden=true
 if(draft&&!e.target.closest('#board,button,#trees,#searchBox,#pop'))finishWriting()
},true)
pop.addEventListener('input',e=>{if(e.target.id==='ink'){ink=e.target.value;toolUI()}else if(e.target.dataset.prop==='brush')size=+e.target.value})
$('search').oninput=()=>{treeUI();$('trees').scrollTop=0}
$('search').onkeydown=e=>{if(e.key==='Enter')$('trees').querySelector('button.found')?.click();if(e.key==='Escape'){$('search').value='';treeUI();$('search').blur()}}
$('picture').onchange=e=>{const f=e.target.files[0];if(f)addImage(f,worldPoint({clientX:board.getBoundingClientRect().left+board.clientWidth/2,clientY:board.getBoundingClientRect().top+board.clientHeight/2}));e.target.value=''}
function checkBackup(d){
 const validId=s=>typeof s==='string'&&/^[\w-]{1,60}$/.test(s)&&!(s in Object.prototype),validColor=s=>/^#[0-9a-f]{6}$/i.test(s)
 const fail=()=>{throw Error('Invalid backup')}
 if(!d||d.version!==1||!d.boards||!Array.isArray(d.custom)||!d.images)fail()
 for(const [k,v] of Object.entries(d.images))if(!validId(k)||!/^data:image\/(png|jpeg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(v))fail()
 for(const c of d.custom){
  if(!validId(c.id)||!c.id.startsWith('user-')||typeof c.name!=='string'||c.img&&!validId(c.img))fail()
  if(c.card){
   if(!Array.isArray(d.boards[c.id]?.figures))fail()
   delete c.img;Object.assign(c,cardMeta(c.id,c.name))
  }else Object.assign(c,{key:'-',icon:'image',group:'Custom maps',artist:'',url:''})
 }
 const validateStyle=o=>{
  if(o.family!==undefined&&!Object.hasOwn(fonts,o.family)||o.align!==undefined&&!alignments.includes(o.align))fail()
  if(o.font!==undefined&&(!Number.isFinite(o.font)||o.font<=0))fail()
  if(o.width!==undefined&&(!Number.isFinite(o.width)||o.width<=0))fail()
 }
 const ids=[...builtin,...d.custom].map(a=>a.id);if(!ids.includes(d.current))fail()
 for(const [id,b] of Object.entries(d.boards)){
 if(!ids.includes(id)||!Array.isArray(b.layers)||b.layers[0]?.id!=='base'||!Array.isArray(b.stages)||b.stages.length<2||b.stages.length>10||!b.stages.every(s=>typeof s==='string')||!Number.isInteger(b.stage)||b.stage<1||b.stage>b.stages.length)fail()
 if(!b.layers.some(l=>l.id===b.active)||b.solo&&!b.layers.some(l=>l.id===b.solo))fail()
 if('figures' in b){
  if(!d.custom.find(c=>c.id===id)?.card||!Array.isArray(b.figures))fail()
  const used=new Set()
  for(const o of b.figures){
   if(!validId(o.id)||used.has(o.id)||o.type!=='figure'||typeof o.name!=='string'||!validColor(o.color)||![o.x,o.y,o.w,o.h,o.rotate,o.opacity,o.size].every(Number.isFinite)||o.w<=0||o.h<=0)fail()
   if(o.img?(!validId(o.img)||!d.images[o.img]):!builtin.some(a=>a.id===o.source&&hasArt(a)))fail()
   used.add(o.id)
  }
 }
 for(const l of b.layers){
 validateStyle(l)
 if(!validId(l.id)||!validColor(l.color)||typeof l.note!=='string'||typeof l.name!=='string'||!Array.isArray(l.seq?.steps))fail()
 if(l.id!=='base'&&![l.x,l.y,l.lx,l.ly].every(Number.isFinite))fail()
 l.seq=normalizeRecord(l.seq,[])
 for(const o of l.seq.steps.flat()){
 validateStyle(o)
 if(!validId(o.id)||![...Object.keys(symbols),...shapes,'arrow','highlight','pen','text','number','image'].includes(o.type)||!validColor(o.color)||![o.x,o.y,o.w,o.h,o.rotate,o.opacity,o.size].every(Number.isFinite))fail()
 for(const k of ['fill','font','strength','speed'])if(k in o&&!Number.isFinite(o[k]))fail()
 if(['text','number'].includes(o.type)&&typeof o.text!=='string'||['pen','highlight','line','arrow'].includes(o.type)&&(!Array.isArray(o.points)||o.points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y))))fail()
 if(o.type==='image'&&(!validId(o.src)||!d.images[o.src]))fail()
 }
 }
 }
}
$('backup').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 try{const d=JSON.parse(await f.text());checkBackup(d)
 confirmAction('Restore backup?',`Replace the current notebook with ${Object.keys(d.boards).length} saved maps from this backup? Export your current notebook first if you want to keep it.`,'Restore',()=>{artCache.clear();surfaces.clear();$('figures').replaceChildren();copy=[];data=d;openMap(d.current)})}catch{toast('Choose a valid MedMap JSON backup.',4500)}
}
function plot(o,pts){
 const line=['arrow','line'].includes(o.type),track=['highlight','pen'].includes(o.type)
 const p=track?pts:[pts[0],pts.at(-1)]
 let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity
 for(const a of p){x1=Math.min(a.x,x1);y1=Math.min(a.y,y1);x2=Math.max(a.x,x2);y2=Math.max(a.y,y2)}
 o.x=(x1+x2)/2;o.y=(y1+y2)/2;o.w=Math.max(2,x2-x1);o.h=Math.max(2,y2-y1)
 if(line||track)o.points=p.map(a=>({x:(a.x-o.x)/o.w,y:(a.y-o.y)/o.h}))
}
function targetInArt(p){
 if(!art)return !map.artist
 if(p.x<0||p.x>=W||p.y<0||p.y>=H)return false
 let d=ctx.getImageData(p.x*R,p.y*R,1,1).data
 return d[3]>12&&(!map.key.startsWith('Heart_')||d[0]+d[1]+d[2]>32)
}
// Keep taps pending until release. A second contact cancels any provisional
// one-finger edit and owns the gesture until all fingers have been lifted.
const contacts=new Map()
let firstContact=null,pinch=null
function cancelDrag(){
 const d=drag;drag=null
 if(!d)return
 if(d.snapshot){m=data.boards[map.id]=JSON.parse(d.snapshot);layersUI();inspector()}
 if(d.kind==='paint'||d.snapshot)render()
}
function pair(){
 const [a,b]=contacts.values()
 const r=board.getBoundingClientRect()
 return {x:(a.clientX+b.clientX-r.left-r.right)/2,y:(a.clientY+b.clientY-r.top-r.bottom)/2,
         span:Math.max(4,Math.hypot(b.clientX-a.clientX,b.clientY-a.clientY))}
}
function beginPinch(){
 firstContact=null;lastTouch={}
 cancelDrag()
 const {x,y,span}=pair()
 pinch={span,zoom,wx:(x-panX)/(zoom*fitScale),wy:(y-panY)/(zoom*fitScale)}
 board.classList.add('navigated')
}
function movePinch(){
 const {x,y,span}=pair()
 zoom=clamp(pinch.zoom*span/pinch.span,MIN_ZOOM,MAX_ZOOM)
 // Translate the same map point to the moving midpoint, even at a zoom limit.
 panX=x-pinch.wx*zoom*fitScale
 panY=y-pinch.wy*zoom*fitScale
 applyZoom()
}
function endGesture(){
 contacts.clear();firstContact=null;pinch=null
 cancelDrag()
}
const tapOnly=()=>draft||mode?.pin||mode?.pending||Object.hasOwn(symbols,tool)||['eraser','text','number'].includes(tool)
const boardControls='button,.float,#mapHead,#chip,#notice'
// Avoid native fling and synthetic clicks after finger drags. Leave the
// controls and text fields to the browser, including their own scrolling.
board.addEventListener('touchstart',e=>{
 if(e.cancelable&&!e.target.closest(boardControls))e.preventDefault()
},{passive:false})
board.addEventListener('pointerdown',e=>{
 if(!ready||e.button===2||e.target.closest(boardControls))return
 if((drag&&!contacts.size)||(contacts.size&&e.pointerType!=='touch'))return
 e.preventDefault();stop()
 if(!draft&&inputTag(document.activeElement))document.activeElement.blur()
 board.setPointerCapture(e.pointerId)
 if(e.pointerType!=='touch'){beginPointer(e);return}
 contacts.set(e.pointerId,e)
 if(contacts.size===1)firstContact=e
 if(contacts.size===2)beginPinch()
})
function beginPointer(e,moving=false){
 const p=worldPoint(e),obj=e.target.closest('[data-obj]')?.dataset.obj,anchor=e.target.closest('[data-pin]')?.dataset.pin,handle=e.target.closest('[data-handle]')?.dataset
 const start=(kind,extra={})=>{drag={kind,p,px:e.clientX,py:e.clientY,id:e.pointerId,...extra}}
 if(space||tool==='hand'||e.button===1||(moving&&tapOnly())){start('pan',{x:panX,y:panY});return}
 if(draft){
  if(draft.kind==='pathology'&&!draft.pt){start('placeDraft',{x:panX,y:panY});return}
  if(!obj&&!anchor&&!handle){start('finishDraft',{x:panX,y:panY});return}
  finishWriting()
 }
 if(mode?.pin){addLayer(p);return}
 if(mode?.pending){placeLayer(p,mode.pending);return}
 if(Object.hasOwn(symbols,tool)){addModifier(tool,p);return}
 if(tool==='text'){textBox(p);return}
 if(tool==='number'){
 const n=1+Math.max(0,...allItems().filter(({o})=>o.type==='number').map(({o})=>+o.text||0))
 addObject(newBoardItem('number',p,{w:42,h:42,text:String(n)}));return}
 if(tool==='eraser'){if(obj&&byId(obj)?.l){selection=[obj];deleteSelectedItems();drawTool('eraser')}else toast('Click a drawing or modifier to erase it.');return}
 if(tool!=='select'){
 const o=newBoardItem(tool,p,tool==='highlight'?{opacity:.4,size:Math.max(size*5,22)}:{})
 start('paint',{o,pts:[p]});return
 }
 if(handle){
 const o=byId(handle.id).o;start(handle.handle,{origin:clone(o),itemId:o.id});return
 }
 const was=!!noteId||!!selection.length
 if(anchor){
 $('pinNote').hidden=true;noteId='';selection=[];m.active=anchor;layersUI();inspector()
 start('pin',{anchor,point:!!e.target.dataset.anchor,origin:{...getLayer(anchor)}});return
 }
 if(obj){
 if(e.shiftKey){setSelection(selection.includes(obj)?selection.filter(i=>i!==obj):[...selection,obj]);return}
 if(!selection.includes(obj))setSelection([obj])
 start('move',{origin:selected().map(e=>clone(e.o))});return
 }
 if(!moving&&!noteId)setSelection([])
 start('pan',{x:panX,y:panY,place:!moving&&!was&&targetInArt(p)})
}
board.addEventListener('pointermove',e=>{
 if(contacts.has(e.pointerId)){
  contacts.set(e.pointerId,e)
  if(pinch){if(contacts.size>=2)movePinch();return}
  if(firstContact){
   if(Math.hypot(e.clientX-firstContact.clientX,e.clientY-firstContact.clientY)<6)return
   beginPointer(firstContact,true);firstContact=null
  }
 }
 const d=drag;if(!d||d.id!==e.pointerId)return
 const dx=e.clientX-d.px,dy=e.clientY-d.py,p=worldPoint(e),x=p.x-d.p.x,y=p.y-d.p.y
 if(!d.moved&&Math.hypot(dx,dy)<3)return
 if(d.kind==='placeDraft'||d.kind==='finishDraft')d.kind='pan'
 if(!d.moved&&!['pan','paint'].includes(d.kind)){
  d.snapshot=JSON.stringify(m)
  if(d.kind!=='pin')writable()
 }
 d.moved=true
 if(d.kind==='pan'){panX=d.x+dx;panY=d.y+dy;applyZoom();return}
 const oldFigures=m.figures?.map(f=>({...f}))
 if(d.kind==='paint'){
 d.pts.push(p);plot(d.o,d.pts);$('handles').innerHTML=renderItem(d.o);return}
 if(d.kind==='pin'){
 const l=getLayer(d.anchor),orig=d.origin;if(d.point){l.x=orig.x+x;l.y=orig.y+y;l.figureId=figureAt(l)?.id}else{l.lx=orig.lx+x;l.ly=orig.ly+y}
 }else if(d.kind==='move'){
 for(const a of d.origin){const o=byId(a.id)?.o;if(o){o.x=a.x+x;o.y=a.y+y;if(o.type!=='figure')o.figureId=figureAt(o)?.id}}
 }else{
 const o=byId(d.itemId).o,a=d.origin
 if(d.kind==='rotate')o.rotate=num(Math.atan2(p.y-o.y,p.x-o.x)*180/Math.PI+90)
 else{const f=clamp(Math.hypot(p.x-o.x,p.y-o.y)/(Math.hypot(d.p.x-o.x,d.p.y-o.y)||1),a.font?Math.min(1,6/a.font):Math.min(1,14/Math.max(a.w,a.h)),Math.max(1,2000/Math.max(a.w,a.h)))
 o.w=a.w*f;o.h=a.h*f;if(a.font){o.font=a.font*f;if(a.width)o.width=a.width*f;measureText(o)}}
 }
 if(oldFigures)followFigures(oldFigures)
 render()
})
function finishPointer(e){
 if(contacts.has(e.pointerId)){
  contacts.delete(e.pointerId)
  if(pinch){
   if(!contacts.size)pinch=null
   else if(contacts.size>=2)beginPinch()
   return
  }
  const initial=firstContact;firstContact=null
  if(initial&&e.type==='pointerup')beginPointer(initial)
 }
 if(e.type!=='pointerup'){if(drag?.id===e.pointerId)cancelDrag();return}
 const d=drag;if(!d||e.pointerId!==d.id)return;drag=null
 if(d.snapshot)before('',d.snapshot)
 if(d.kind==='placeDraft'||d.kind==='finishDraft'){finishWriting(false,d.p);return}
 if(d.kind==='pan'){if(noteId&&!d.moved){emptyView();refresh()}else if(!d.moved&&d.place)addLayer(d.p);return}
 if(d.kind==='paint'){
 const t=d.o.type
 if(!d.moved){if(['pen','highlight'].includes(t)){plot(d.o,[d.p,{x:d.p.x+.1,y:d.p.y}])}
 else if(['arrow','line'].includes(t))plot(d.o,[d.p,{x:d.p.x+120,y:d.p.y-50}])}
 addObject(d.o)
 if(['pen','highlight'].includes(t))drawTool(t)
 return}
 if(d.kind==='pin'&&!d.moved){openNote(d.anchor);return}
 if(d.kind==='move'&&!d.moved&&selection.length===1){
 const now=performance.now(),o=one()
 if(o&&['text','number'].includes(o.type)&&lastTouch.id===o.id&&now-lastTouch.time<430)textBox(null,o)
 lastTouch={id:o?.id,time:now}
 }
 inspector();render();save()
}
let lastTouch={}
board.addEventListener('pointerup',finishPointer);board.addEventListener('pointercancel',finishPointer)
board.addEventListener('lostpointercapture',e=>{if(e.target===board)finishPointer(e)})
board.addEventListener('contextmenu',e=>{if(!e.target.closest('input,textarea,.float'))e.preventDefault()})
board.addEventListener('gesturestart',e=>{if(!e.target.closest('.float'))e.preventDefault()},{passive:false})
board.addEventListener('gesturechange',e=>{if(!e.target.closest('.float'))e.preventDefault()},{passive:false})
board.addEventListener('wheel',e=>{
 if(e.target.closest('#writer,#pinNote,#options,#tools'))return
 e.preventDefault();setZoomAt(zoom*Math.exp(-e.deltaY*.00135),e.clientX,e.clientY)
},{passive:false})
$('modifiers').addEventListener('dragstart',e=>{let el=e.target.closest('[data-mod]');if(el){e.dataTransfer.setData('application/x-medmap',el.dataset.mod);e.dataTransfer.effectAllowed='copy'}})
board.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'})
board.addEventListener('drop',e=>{e.preventDefault();const k=e.dataTransfer.getData('application/x-medmap'),p=worldPoint(e)
 board.classList.remove('dropping')
 const id=e.dataTransfer.getData('application/x-medmap-figure')
 if(id)insertFigure(id,p)
 else if(Object.hasOwn(symbols,k))addModifier(k,p)
 else if(e.dataTransfer.files[0])addImage(e.dataTransfer.files[0],p)
})
window.addEventListener('paste',e=>{if(dialog.open||inputTag(e.target))return;const f=e.clipboardData.files[0];if(f){e.preventDefault();addImage(f)}})
window.addEventListener('keydown',e=>{
 if(!ready||dialog.open)return
 if(draft&&e.key==='Escape'){finishWriting(true);return}
 if(draft&&!inputTag(e.target)&&!e.ctrlKey&&!e.metaKey){
  if(e.key===' '){e.preventDefault();space=true;return}
  if(e.key==='Enter'){e.preventDefault();finishWriting(false,null,true);return}
  if(e.key.length===1){$('writing').focus();return}
 }
 if(inputTag(e.target)){if(e.key==='Escape'&&e.target.closest('#pinNote')){emptyView();refresh()}return}
 let k=e.key.toLowerCase(),mod=e.ctrlKey||e.metaKey
 if(mod){
  if(k==='c'&&e.shiftKey){e.preventDefault();exportPage('png',true);return}
 if(k==='z'){e.preventDefault();e.shiftKey?redoBoard():undoBoard()}
 else if(k==='y'){e.preventDefault();redoBoard()}
 else if(k==='c'&&selection.length){e.preventDefault();copySelectedItems()}
 else if(k==='v'&&copy.length){e.preventDefault();pasteCopiedItems()}
 else if(k==='d'&&selection.length){e.preventDefault();copySelectedItems();pasteCopiedItems()}
 else if(k==='s'){e.preventDefault();saveCard()}
 return}
 if(k===' '){e.preventDefault();space=true;board.style.cursor='grab';return}
 if(e.repeat&&!k.startsWith('arrow'))return
 if(k==='escape'){closeSide();stop();emptyView();toast('');refresh();return}
 if(k==='/'){e.preventDefault();browse();return}
 if(k==='delete'||k==='backspace'){e.preventDefault();deleteSelectedItems();return}
 if(k.startsWith('arrow')&&selection.length){e.preventDefault();before('nudge');const old=m.figures?.map(f=>({...f}));for(let o of writable()){const d=e.shiftKey?10:1;o.x+=d*((k==='arrowright')-(k==='arrowleft'));o.y+=d*((k==='arrowdown')-(k==='arrowup'))}if(old)followFigures(old);render();save();return}
 if(k==='f')toggleFocus()
 if(k==='r')modifySelected(o=>o.rotate=(o.rotate+15)%360)
 if(k==='0'){zoom=1;panX=panY=0;applyZoom()}
 if(k==='+'||k==='=')zoomBy(1.2)
 if(k==='-')zoomBy(1/1.2)
 const t={v:'select',h:'hand',p:'pen',b:'highlight',e:'eraser',a:'arrow',t:'text',n:'number',i:'image',s:'shapes'}[k]
 if(t)startTool(t,document.querySelector('[data-act="tool:shapes"]'))
})
window.addEventListener('keyup',e=>{if(e.key===' '){space=false;toolUI()}})
window.addEventListener('blur',()=>{space=false;endGesture()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)endGesture()})
let windowWidth=innerWidth
window.addEventListener('resize',()=>{
 if(windowWidth!==innerWidth){windowWidth=innerWidth;closeSide();pop.hidden=true}
})
new ResizeObserver(()=>{
 if(!ready)return
 const old=fitScale
 const s=Math.max(.04,Math.min(board.clientWidth/W,board.clientHeight/H))
 panX*=s/old;panY*=s/old
 applyZoom()
 if(contacts.size>=2)beginPinch()
}).observe(board)
