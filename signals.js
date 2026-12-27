(()=>{
const root=document.getElementById('signals')
if(!root)return
const meta={
co2:['Atmosphere','CO₂ at Mauna Loa','ppm','Carbon dioxide at Mauna Loa','Daily mean concentration in dry air at one Hawaiian observatory. Seasonal plant growth and decay affect the curve. Recent observations are preliminary.','NOAA Global Monitoring Laboratory','https://gml.noaa.gov/ccgg/trends/data.html',300,600],
reef:['Biosphere','Reef heat stress','%','Reefs under thermal stress','Share of global reef-containing 5 km grid cells at Bleaching Alert Level 1 or higher that day. Heat stress indicates a risk of bleaching. Actual damage requires field observations.','NOAA Coral Reef Watch · v3.1','https://www.coralreefwatch.noaa.gov/product/5km/index_5km_bse-singleday_alertlevel1.php',0,100],
eu:['Platforms','Full automation','%','Who makes moderation decisions?','Share of statements submitted to the EU database that platforms marked fully automated. Each statement counts once. Changes in reporting volumes can shift the share. The data do not measure the accuracy of decisions.','European Commission · DSA','https://transparency.dsa.ec.europa.eu/explore-data/download',0,100],
ioda:['Connectivity','Outage signals','countries','Where did connectivity drop?','Distinct country codes with at least one country-level IODA outage event starting that UTC day. Signals can reflect faults, weather or deliberate restrictions. This count cannot establish intent.','Georgia Tech · IODA','https://ioda.inetintel.cc.gatech.edu/',1,260],
metr:['AI capability','Task horizon','h','Tasks at 50% success','Each dot shows a model at release. The duration is the time a human expert would need for a task the model is predicted to complete with 50% probability. Estimates beyond 16 hours are especially uncertain. This benchmark does not test resistance to shutdown.','METR · Time Horizon 1.1','https://metr.org/time-horizons/',0,100000]}
const keys=Object.keys(meta),$=s=>root.querySelector(s),date=s=>new Date(s+'T00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}),num=(v,p=2)=>v.toLocaleString('en-US',{maximumFractionDigits:p})
let db=JSON.parse(document.getElementById('seed').textContent),key='co2',span=0,series=[],coords=[],mode='Built-in snapshot'
const val=(k,x)=>k==='metr'?num(x/60, x<6?4:2):num(x,k==='reef'?3:2)
const fmt=(k,x)=>val(k,x)+' '+meta[k][2]
function valid(d){
return d.version===1&&Date.parse(d.attempt)<=Date.now()+86400000&&Date.parse(d.attempt)>=Date.parse(db.attempt)&&keys.every(k=>{
 const f=d.feeds[k],a=f.rows
 return Number.isFinite(Date.parse(f.checked))&&typeof f.ok==='boolean'&&a.length>=db.feeds[k].rows.length&&a.at(-1)[0]>=db.feeds[k].rows.at(-1)[0]&&a.every(([s,x,y,z],i)=>/^\d{4}-\d\d-\d\d$/.test(s)&&isFinite(Date.parse(s))&&(!i||s>=a[i-1][0])&&Number.isFinite(x)&&x>=meta[k][7]&&x<=meta[k][8]&&(k!=='eu'||(Number.isInteger(y)&&z>=y&&z>0))&&(k!=='metr'||typeof y==='string'))
})}
function status(k){
 const f=db.feeds[k],age=(Date.now()-Date.parse(f.checked))/86400000
 return age>14?'Archived':!f.ok||age>1.5||(k!=='metr'&&Date.now()-Date.parse(f.rows.at(-1)[0])>86400000*4)?'Delayed':k==='metr'?'By release':'Daily'
}
function points(a,w,h,pad=0){
 const xs=a.map(r=>Date.parse(r[0])),ys=a.map(r=>r[1]),min=Math.min(...ys),max=Math.max(...ys)
 return a.map((r,i)=>[pad+(w-2*pad)*(xs[i]-xs[0])/(xs.at(-1)-xs[0]||1),h-4-(h-8)*(max===min?.5:(r[1]-min)/(max-min))])
}
function path(pts,a,k){
 if(k==='metr')return pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="currentColor"/>').join('')
 return '<path fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="'+pts.map(([x,y],i)=>(!i||Date.parse(a[i][0])-Date.parse(a[i-1][0])>86400000?'M':'L')+x.toFixed(1)+' '+y.toFixed(1)).join(' ')+'"/>'
}
function rail(){
 $('.rp-rail').innerHTML=keys.map((k,i)=>{
 const [category,name,unit]=meta[k],rows=db.feeds[k].rows,a=rows.slice(k==='metr'?0:-30),[d,v]=a.at(-1)
 return '<button type="button" data-id="'+k+'" aria-pressed="'+(k===key)+'"><span class="rp-no">0'+(i+1)+' / '+category+'</span><span class="rp-label">'+name+'</span><strong>'+val(k,v)+' <small>'+unit+'</small></strong><svg aria-hidden="true" viewBox="0 0 180 36" preserveAspectRatio="none">'+path(points(a,180,36,3),a,k)+'</svg><span class="rp-small">'+date(d)+(status(k)==='Delayed'||status(k)==='Archived'?' · '+status(k):'')+'</span></button>'
 }).join('')
 $('.rp-bottom span').textContent=mode+' · '+keys.filter(k=>['Daily','By release'].includes(status(k))).length+' of 5 feeds up to date'
}
function render(){
 const f=db.feeds[key], m=meta[key],t=Date.parse(f.rows.at(-1)[0])
 series=f.rows.filter(r=>!span||t-Date.parse(r[0])<span*86400000)
 $('.rp-copy').innerHTML='<div class="rp-k">'+status(key)+' · '+series.length+' observations</div><h3>'+m[3]+'</h3><p>'+m[4]+'</p><a target="_blank" rel="noopener" href="'+m[6]+'">'+m[5]+' ↗</a><p class="rp-small">Last successful check · '+new Date(f.checked).toISOString().slice(0,16).replace('T',' ')+' UTC</p>'
 $('.rp-tools').innerHTML=(key==='metr'?[365,1095,0]:[7,30,0]).map(n=>'<button type="button" data-span="'+n+'" aria-pressed="'+(span===n)+'">'+(n>90?n/365+'Y':n?n+'D':'All')+'</button>').join('')
 const g=$('.rp-graph'),w=Math.max(240,g.clientWidth),h=g.clientHeight-39,ys=series.map(r=>r[1]),top=Math.max(...ys),bottom=Math.min(...ys)
 coords=points(series,w-53,h,5).map(([x,y])=>[x+52,y+9])
 let html=''
 for(let i=0;i<5;i++){
  const y=13+(h-8)*i/4
  html+='<path stroke="#cedad3" stroke-dasharray="3 4" d="M53 '+y+' H'+w+'"/><text fill="#46625b" font-size="11" y="'+(y+4)+'" x="0">'+val(key,top-(top-bottom)*i/4)+'</text>'
 }
 g.innerHTML=html+path(coords,series,key)+'<path id="guide" stroke="#b84b20" stroke-dasharray="3 3"/><circle id="focusDot" r="5" fill="#b84b20" stroke="white" stroke-width="2"/><g font-size="12" fill="#46625b" transform="translate(0 '+(h+33)+')"><text x="52">'+date(series[0][0])+'</text><text x="'+(w-2)+'" text-anchor="end">'+date(series.at(-1)[0])+'</text></g>'
 g.setAttribute('aria-valuemax',series.length-1);g.setAttribute('aria-label',m[1]+' history')
 select(series.length-1)
}
function select(i){
 const g=$('.rp-graph'),[x,y]=coords[i],[d,v,a,b,c]=series[i]
 $('#guide').setAttribute('d','M'+x+' 8 V'+(g.clientHeight-28))
 $('#focusDot').setAttribute('cx',x);$('#focusDot').setAttribute('cy',y)
 $('.rp-value').textContent=fmt(key,v)
 $('#rp-date').textContent=date(d)
 const detail=key==='eu'?num(a)+' fully automated / '+num(b)+' statements':key==='metr'?a+(b!=null&&c!=null?' · interval '+num(b/60)+'–'+num(c/60)+' h':''):i?'Change from previous observation: '+(v>series[i-1][1]?'+':'')+num(v-series[i-1][1],3)+' '+(key==='reef'?'percentage points':meta[key][2]):'First observation in range'
 $('.rp-note').textContent=detail;g.setAttribute('aria-valuenow',i);g.setAttribute('aria-valuetext',date(d)+' '+fmt(key,v)+' '+detail)
}
root.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 if(b.dataset.id){key=b.dataset.id;span=0;root.querySelectorAll('[data-id]').forEach(el=>el.setAttribute('aria-pressed',el===b));if(innerWidth<741)b.scrollIntoView({block:'nearest',inline:'center'})}
 else if(b.dataset.span!==undefined)span=+b.dataset.span
 else return
 render();if(b.dataset.span!==undefined)$('[data-span="'+span+'"]').focus({preventScroll:true})
})
const g=$('.rp-graph')
g.onpointermove=g.onpointerdown=e=>{
 const b=g.getBoundingClientRect(),f=([x,y])=>Math.abs(x+b.left-e.clientX)+(key==='metr'?Math.abs(y+b.top-e.clientY):0)
 select(coords.reduce((j,p,i)=>f(p)<f(coords[j])?i:j,0))
}
g.onkeydown=e=>{const i=+g.getAttribute('aria-valuenow'),n=series.length-1,v={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i+1,ArrowDown:i-1,End:n,Home:0}[e.key];if(v!=null){e.preventDefault();select(Math.max(0,Math.min(n,v)))}}
const cache='roninFeed1'
try{const d=JSON.parse(localStorage.getItem(cache));if(d&&valid(d)){db=d;mode='Saved snapshot'}}catch{}
rail();render();new ResizeObserver(render).observe(g)
async function update(){
 for(const url of ['https://raw.githubusercontent.com/dsaklakov/ronin-protocol-website/main/data/observatory.json','https://dsaklakov.github.io/ronin-protocol-website/data/observatory.json','data/observatory.json']){
  try{
   const res=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(7500),credentials:'omit',referrerPolicy:'no-referrer'})
   if(!res.ok)continue
   const d=await res.json();if(!valid(d))continue
   db=d;mode=url.startsWith('https')?'Ronin data archive':'Deployment snapshot';rail();render()
   try{localStorage.setItem(cache,JSON.stringify(db))}catch{}
   return
  }catch{}
 }
}
update();setInterval(update,3600000)
})()
