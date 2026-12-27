(()=>{
const [tasks,notes]=window.roninTexts,docs=[...tasks,...notes]
document.body.insertAdjacentHTML('beforeend',`
<button type="button" class="rp-fab" aria-label="Ask Ronin" data-chat aria-haspopup="dialog"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 18C1 15 1 8 5 5S16 1 20 6 21 18 14 20Q10 21 8 19L3 22Z"/><path d="M7 10h10m-10 4h6"/></svg>Ask Ronin</button>
<dialog class="rp-chat" aria-labelledby="rp-title">
<header><div class="rp-ends"><div><div class="rp-k rp-mode">Project guide</div><h2 id="rp-title">Ask Ronin</h2></div><button aria-label="Close guide" type="button" id="rp-close">×</button></div></header>
<div class="rp-scroll"><p>What would you like to change? Describe a problem, a skill or an idea. I’ll find a relevant protocol and help draft a proposal.</p>
<div class="rp-tags"><button data-example="I can code. How can I test whether AI agents wait for human review?">I can code</button><button data-example="People in my district have unreliable drinking water. How can I document it?">Report a problem</button><button data-example="I want to propose a wildlife corridor study.">Propose a study</button></div>
<div id="rp-log" role="log" aria-live="polite"></div></div>
<form><div class="rp-ends"><button type="button" id="rp-model">Enable Qwen · 491 MB</button><button type="button" id="rp-clear">Clear chat</button></div>
<p id="rp-status" class="rp-foot" role="status">Search works now. Optional Qwen runs locally. Model files come from Hugging Face and jsDelivr.</p>
<label for="rp-question" class="rp-foot" style="display:block;margin:8px 0">Leave out names, contact details and sensitive locations.</label>
<textarea id="rp-question" maxlength="900" rows="2" placeholder="I have two hours a week and…"></textarea>
<div class="rp-ends"><button type="button" id="rp-compose" disabled>Draft proposal</button><button type="submit" class="rp-primary" id="rp-send">Ask ↑</button></div>
<div class="rp-foot">Chat stays on this page. Nothing is submitted automatically.</div></form></dialog>`)
const d=document.querySelector('.rp-chat'),$=s=>d.querySelector(s),log=$('#rp-log'),field=$('#rp-question'),box=$('.rp-scroll'),model=$('#rp-model'),status=$('#rp-status'),submit=$('#rp-send'),compose=$('#rp-compose')
let engine,turns=[],active,ctrl,epoch=0
const bottom=()=>{box.scrollTop=box.scrollHeight}
function element(tag,text,cls='',parent=log){
 const e=document.createElement(tag);e.className=cls;e.textContent=text;parent.append(e);return e
}
const say=(s,cls='')=>element('div',s,'rp-answer '+cls)
function link(label,href,parent){
 const e=element('a',label,'',parent);e.href=href;e.target='_blank';e.rel='noopener noreferrer';return e
}
const panel=document.querySelector('#signals')
if(panel)new IntersectionObserver(entries=>document.querySelector('.rp-fab').classList.toggle('rp-compact',entries[0].isIntersecting),{threshold:0.25}).observe(panel)
const stop=new Set('an to at as of the what is can this a my me have am from your could would with you that how and help like for our on want do some about we in it are need project protocol first time know мне или это как что мне хочу могу наш для про'.split(' '))
function tokens(s){return (s.toLowerCase().match(/[a-zа-яё0-9]+/gi)||[]).filter(w=>w.length>1&&!stop.has(w)).map(w=>/[а-яё]/.test(w)?w.slice(0,5):w.length>4?w.replace(/s$/,''):w)}
const vectors=docs.map(x=>tokens([x.title,x.title,x.role,x.tags,x.tags,x.task,x.output,x.text].join(' ')))
function rank(s){
 const words=[...new Set(tokens(s))],number=s.match(/(?:protocol|протокол)\s*0?(1[0-2]|[1-9])\b/i)
 return docs.map((doc,i)=>{
  const vec=vectors[i]
  let score=0
  for(const tok of words){
   const n=vec.filter(x=>x===tok).length
   const df=vectors.filter(ar=>ar.includes(tok)).length
   score+=Math.log(1+(docs.length-df+.5)/(df+.5))*n*2.2/(n+1.2*(.25+.75*vec.length/90))
  }
  if(number&&+doc.code===+number[1])score+=100
  if(doc.code==='01'&&/coding|code|programmer|software|python|программист/i.test(s))score+=2
  if(doc.code==='10'&&/journalist|journalism|writing|writer|data analyst|fact.check/i.test(s))score+=3
  if(doc.code==='04'&&/lawyer|attorney|law student/i.test(s))score+=5
  if(doc.code==='02'&&/drinking water|tap water|водоснабж|питьев/i.test(s))score+=5
  if(doc===active)score+=.65
  return {doc,score}
 }).sort((a,b)=>b.score-a.score)
}
function refs(t,extra){
 const row=element('div','','rp-ref')
 if(t){link('Protocol '+t.code,'protocols.html#protocol-'+t.code,row);row.append(' · ');link('Participation task','participate.html#task-'+t.code,row)}
 if(extra){if(t)row.append(' · ');link(extra.title,extra.url,row)}
}
function record(doc){return [doc.title,doc.text,doc.task,doc.output].filter(Boolean).join('. ')}
async function ask(s){
 s=s.trim();if(!s||ctrl)return
 field.value='';say(s,'rp-user')
 const scores=rank(s),best=scores[0],task=scores.find(r=>r.doc.code&&r.score>0)?.doc,extra=scores.find(r=>r.doc.url&&r.score>1.8)?.doc
 if(!best.score&&!engine){
  say('Which issue should we start with? Try a topic such as safe water, automated decisions, court orders, wildlife or access to funds. You can also name a protocol number.')
  refs(null,{title:'Explore the 12 protocols',url:'protocols.html'});bottom();return
 }
 if(task)active=task
 const prev=turns.at(-1);turns.push(s);compose.disabled=false
 const primary=best.score?best.doc:notes.at(-1), ru=/[а-яё]/i.test(s)
 if(primary.url&&!engine)say(primary.title+'\n'+primary.text.slice(0,410).replace(/\s+\S*$/,'')+'…')
 if(task){
  say(task.code+' · '+task.title+'\n'+(ru?'Задача из реестра':'Suggested first step')+'\n'+task.task+'.\n\n'+(ru?'Результат':'What to share')+'\n'+task.output+'.')
 }
 refs(task,primary.url?primary:extra)
 if(!engine){
  say(ru?'Что вы уже наблюдали и какие данные можно проверить независимо? Для свободного диалога включите Qwen.':turns.length===1?'What have you already observed, and what can someone else verify? Add a detail, or select Draft proposal.':'Your notes are included in the draft. Enable Qwen for a tailored reply or select Draft proposal.')
  bottom();return
 }
 ctrl=new AbortController();const serial=epoch
 submit.textContent='Stop';say('Qwen · local draft, check against sources','rp-small');const out=say('Reading the project notes…');bottom()
 try{
 const context=[...new Set([primary,task,extra].filter(Boolean))].map(record).join('\n').slice(0,820)
 const messages=[{role:'system',content:'Help a Ronin Protocol volunteer. Answer in the user’s language in 3 short sentences. Use only the project excerpts. Suggest one concrete test adapted to their skills and ask one clarification. Avoid personal data. Never invent contacts, results, approvals or promises. You cannot submit anything.\nExcerpts:\n'+context},{role:'user',content:(prev?'Previous note: '+prev.slice(0,210)+'\n':'')+s.slice(0,650)}]
 const result=await engine.createChatCompletion(messages,{nPredict:125,sampling:{temp:.28,top_p:.85},abortSignal:ctrl.signal,onNewToken:(_t,_b,str)=>{if(serial===epoch){out.textContent=str;bottom()}}})
 if(serial===epoch)out.textContent=result||'Generation stopped.'
 }catch{if(serial===epoch)out.textContent='Generation stopped. The project excerpts and draft remain available.'}
 finally{ctrl=null;submit.textContent='Ask ↑';bottom()}
}
$('#rp-close').onclick=()=>d.close()
d.onclose=()=>{ctrl?.abort();document.body.style.overflow=oldOverflow}
let oldOverflow=''
document.querySelectorAll('[data-chat]').forEach(b=>b.onclick=()=>{
 oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';d.showModal()
 if(b.closest('#signals')){const k=document.querySelector('.rp-rail [aria-pressed=true]')?.dataset.id
 field.value=({co2:'I want to study long-term climate trends. ',reef:'I want to investigate coral reef heat stress. ',eu:'I want to audit automated moderation decisions. ',ioda:'I want to document internet outages. ',metr:'I want to test AI safety as task horizons grow. '})[k]||''}
 field.focus()
})
$('#rp-clear').onclick=()=>{epoch++;ctrl?.abort();turns=[];active=null;log.replaceChildren();field.value='';compose.disabled=true;field.focus()}
d.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>ask(b.dataset.example))
$('form').onsubmit=e=>{e.preventDefault();if(ctrl)ctrl.abort();else ask(field.value)}
field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(field.value)}}
compose.onclick=()=>{
 const panel=element('div','','rp-draft')
 element('strong','Your proposal · edit before sharing','',panel)
 const ta=element('textarea','','',panel);ta.rows=6;ta.setAttribute('aria-label','Proposal draft')
 ta.value=(active?'Protocol '+active.code+' · '+active.title:'Ronin Protocol')+'\n\n'+turns.join('\n')+(active?'\n\nPossible first step: '+active.task+'.\nDeliverable: '+active.output+'.':'')+'\n\nEvidence or public sources: \nTime available: '
 const actions=element('div','','rp-tags',panel),copy=element('button','Copy draft','',actions)
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(ta.value);copy.textContent='Copied'}catch{ta.select();copy.textContent='Select and copy'}}
 const save=element('button','Save .txt','',actions);save.onclick=()=>{const url=URL.createObjectURL(new Blob([ta.value],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='Ronin-proposal.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
 element('p','For public suggestions only. Remove identifying details, copy the draft, then paste and submit it on GitHub. A GitHub account is required.','rp-foot',panel)
 link('Open a public GitHub issue ↗','https://github.com/dsaklakov/ronin-protocol-website/issues/new',panel);bottom()
}
model.onclick=async()=>{
 model.disabled=true;model.textContent='Loading Qwen…';status.textContent='Downloading the local model. Project search stays available.'
 try{
 const base='https://cdn.jsdelivr.net/npm/@wllama/wllama@2.3.7/esm/'
 const {Wllama}=await import(base+'index.js')
 const url='https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf'
 const cache=await window.caches?.open('ronin-q4-v1').catch(()=>null)
 let blob=await (await cache?.match(url))?.blob()
 if(!blob||blob.size!==491400032){
  const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(420000)})
  if(!res.ok)throw Error('download')
  const reader=res.body.getReader();let total=0
  const stream=new ReadableStream({async pull(c){try{const {done,value}=await reader.read();if(done){c.close();return}total+=value.length;model.textContent='Qwen · '+Math.floor(total/4914000)+'%';c.enqueue(value)}catch(err){c.error(err)}}})
  blob=await new Response(stream).blob()
  if(blob.size!==491400032)throw Error('incomplete download')
  if(cache)cache.put(url,new Response(blob)).catch(()=>{})
 }
 model.textContent='Starting Qwen…'
 const local=new Wllama({'single-thread/wllama.wasm':base+'single-thread/wllama.wasm'})
 await local.loadModel([blob],{n_ctx:2048,n_threads:1})
 engine=local;model.textContent='Qwen enabled';$('.rp-mode').textContent='Qwen 2.5 · 0.5B · local';status.textContent='Answers use excerpts from this site. Check the linked sources.'
 if(turns.length&&!ctrl){const again=element('button','Discuss my last note with Qwen');again.onclick=()=>{again.remove();ask(turns.pop())};bottom()}
 }catch{model.textContent='Retry Qwen · 491 MB';model.disabled=false;status.textContent='Local AI could not start. Check memory and connectivity. Project search and drafts still work.'}
}
})()
