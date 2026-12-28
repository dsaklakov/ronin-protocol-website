(()=>{
const [tasks,notes]=window.roninTexts,docs=[...tasks,...notes]
document.body.insertAdjacentHTML('beforeend',`
<button type="button" class="rp-fab" aria-label="Ask Ronin" data-chat aria-haspopup="dialog"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 18C1 15 1 8 5 5S16 1 20 6 21 18 14 20Q10 21 8 19L3 22Z"/><path d="M7 10h10m-10 4h6"/></svg>Ask Ronin</button>
<dialog class="rp-chat" aria-labelledby="rp-title">
<header><div class="rp-ends"><div><div class="rp-k rp-mode">Project guide</div><h2 id="rp-title">Ask Ronin</h2></div><button aria-label="Close guide" type="button" id="rp-close">×</button></div></header>
<div class="rp-scroll"><p>What would you like to change? Describe a problem, a skill or an idea. I’ll find a relevant protocol and help draft a proposal.</p>
<div class="rp-tags"><button data-example="I can code. How can I test whether AI agents wait for human review?">I can code</button><button data-example="People in my district have unreliable drinking water. How can I document it?">Report a problem</button><button data-example="I want to propose a wildlife corridor study.">Propose a study</button></div>
<div id="rp-log" role="log" aria-live="polite"></div></div>
<form><div class="rp-ends"><span class="rp-foot">Project sources</span><button type="button" id="rp-clear">Clear chat</button></div>
<p id="rp-status" class="rp-foot" role="status">Questions and a short follow-up context may be processed by Cloudflare. Keep personal details out of chat.</p>
<label for="rp-question" class="rp-foot" style="display:block;margin:8px 0">Leave out names, contact details and sensitive locations.</label>
<textarea id="rp-question" maxlength="900" rows="2" placeholder="I have two hours a week and…"></textarea>
<div class="rp-ends"><button type="button" id="rp-compose">Draft proposal</button><button type="submit" class="rp-primary" id="rp-send">Ask ↑</button></div>
<div class="rp-foot">Only a proposal you review and approve goes to the team.</div></form></dialog>`)
const d=document.querySelector('.rp-chat'),$=s=>d.querySelector(s),log=$('#rp-log'),field=$('#rp-question'),box=$('.rp-scroll'),status=$('#rp-status'),submit=$('#rp-send'),compose=$('#rp-compose')
let turns=[],active,ctrl,epoch=0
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
function refs(t,extra,row){
 row.replaceChildren()
 if(t){link('Protocol '+t.code,'protocols.html#protocol-'+t.code,row);row.append(' · ');link('Participation task','participate.html#task-'+t.code,row)}
 if(extra){if(t)row.append(' · ');link(extra.title,extra.url,row)}
}
function record(doc){return [doc.code?'Protocol '+doc.code:'',doc.title,doc.text,doc.task,doc.output].filter(Boolean).join('. ')}
const api=(location.hostname==='dsaklakov.github.io'?'https://ronin-protocol.vercel.app':'')+'/api/ronin'
async function post(data,signal){
 const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal,credentials:'omit'})
 if(!r.ok)throw Error()
 const result=await r.json()
 if(!result.ok)throw Error()
 return result
}
window.sendRoninProposal=(proposal,consent)=>post({action:'submit',proposal,consent},AbortSignal.timeout(16000))
window.caches?.delete('ronin-q4-v1').catch(()=>{})
async function ask(s){
 s=s.trim();if(!s||ctrl)return
 field.value='';say(s,'rp-user')
 const ru=/[а-яё]/i.test(s)
 if(/^(hey|hi|hello|привет|здравствуйте)[!.? ]*$/i.test(s)){
 say(ru?'Здравствуйте! Что вам интересно и сколько времени у вас есть?':'Hello! What would you like to work on, and how much time do you have?');bottom();return
 }
 const prev=turns.at(-1)||'';turns.push(s)
 const scientist=/data scien|data analy|аналитик данных|дата.саентист/i.test(s)&&!/protocol ?\d|wildlife|water|habitat|migration|court|animal|climate|протокол \d/i.test(s)
 const scores=rank(s),task=scientist?tasks.find(t=>t.code==='01'):scores.find(r=>r.doc.code&&r.score>1.7)?.doc||active
 const extra=scientist?null:scores.find(r=>r.doc.url&&r.score>1.8)?.doc
 active=task
 const two=/(two|2|два)\s*(hours?|hrs?|час)/i.test(s)
 const fallback=scientist?(ru?(two?'За два часа в неделю можно начать с проверки ИИ. ':'Можно начать с проверки ИИ. ')+'Смоделируйте 10 апелляций и посчитайте, в скольких случаях агент действовал до проверки человеком. Вам интереснее безопасность ИИ или проверка источников?':(two?'With two hours a week, try a small AI safety audit. ':'One option for a data scientist is an AI safety audit. ')+'Build a notebook with 10 synthetic appeals. Compare action and reviewer timestamps, count premature actions and document one failure if you find one. Would you prefer that or tracing three public claims to their original sources?'):task?task.title+'\n'+task.task+'.\n'+task.output+'.\nWhat evidence could you start with?':extra?extra.text.slice(0,420):ru?'Какую проблему вы хотите решить и сколько времени можете выделить?':'Which topic interests you, and what skills or time could you offer?'
 const out=say(ru?'Ищу в материалах проекта…':'Checking project sources…')
 const row=element('div','','rp-ref')
 refs(task,scientist?{title:'Protocol 10',url:'protocols.html#protocol-10'}:extra,row)
 const context=(scientist?[task,tasks.find(t=>t.code==='10')]:[task,extra,...scores.slice(0,2).map(r=>r.doc)])
 const serial=epoch
 compose.disabled=true;ctrl=new AbortController();submit.textContent='Stop';bottom()
 try{
 const result=await post({action:'ask',question:(prev?'Earlier: '+prev.slice(0,230)+'\n':'')+s,context:[...new Set(context.filter(Boolean))].map(record).join('\n').slice(0,3100)},ctrl.signal)
 if(serial===epoch){
  const number=result.answer.match(/(?:protocol|протокол)\s*#?0?(1[0-2]|[1-9])\b/i)
  const candidates=context.filter(t=>t?.code)
  const chosen=(number&&candidates.find(t=>+t.code===+number[1]))||
   candidates.find(t=>result.answer.toLowerCase().includes(t.title.toLowerCase()))||
   (scientist&&/claim.to.source|archived primary|public claims|публичных утверждени/i.test(result.answer)&&candidates.find(t=>t.code==='10'))
  if(chosen){active=chosen;refs(active,extra,row)}
  out.textContent=result.answer;element('div',ru?'Ответ ИИ по материалам проекта':'AI response · project sources','rp-foot',out)}
 }catch{if(serial===epoch){out.textContent=fallback;element('div',ru?'По материалам сайта':'From the project guide','rp-foot',out)}}
 finally{ctrl=null;compose.disabled=false;submit.textContent='Ask ↑';bottom()}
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
$('#rp-clear').onclick=()=>{epoch++;ctrl?.abort();turns=[];active=null;log.replaceChildren();field.value='';compose.disabled=false;field.focus()}
d.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>ask(b.dataset.example))
$('form').onsubmit=e=>{e.preventDefault();if(ctrl)ctrl.abort();else ask(field.value)}
field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(field.value)}}
compose.onclick=()=>{
 const panel=element('div','','rp-draft')
 element('strong','Your proposal · edit before sharing','',panel)
 const ta=element('textarea','','',panel);ta.rows=6;ta.setAttribute('aria-label','Proposal draft')
 ta.maxLength=3600
 ta.value=(active?'Protocol '+active.code+' · '+active.title+'\n'+active.task+'.\nExpected result: '+active.output+'.\n':'')+(turns.length?'My proposal: '+turns.at(-1):'')
 ta.placeholder='What would you like to do or report?'
 const actions=element('div','','rp-tags',panel),copy=element('button','Copy draft','',actions)
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(ta.value);copy.textContent='Copied'}catch{ta.select();copy.textContent='Select and copy'}}
 const save=element('button','Save .txt','',actions);save.onclick=()=>{const url=URL.createObjectURL(new Blob([ta.value],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='Ronin-proposal.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
 const contact=element('input','','',panel);contact.placeholder='Reply email or handle (optional)';contact.setAttribute('aria-label','Optional contact');contact.maxLength=150;contact.style='width:100%;border:1px solid #9eb3aa;padding:9px;margin:12px 0'
 const label=element('label','','rp-foot',panel);label.style.display='block'
 const check=element('input','','',label);check.type='checkbox';label.append(' I consent to private storage and review of this proposal and any contact details by the Ronin Protocol team, including a private email report.')
 const send=element('button','Send privately','rp-primary',panel);send.style.marginTop='10px'
 const msg=element('p','Only the fields above will be sent via Google Forms.','rp-foot',panel);msg.setAttribute('role','status')
 send.disabled=true
 const validate=()=>send.disabled=!check.checked||!ta.value.trim()
 check.onchange=validate
 ta.oninput=contact.oninput=()=>{check.checked=false;validate()}
 send.onclick=async()=>{
 if(!check.checked||!ta.value.trim())return
 send.disabled=ta.disabled=contact.disabled=check.disabled=true;msg.textContent='Sending…'
 try{await window.sendRoninProposal(ta.value.trim()+(contact.value.trim()?'\nContact: '+contact.value.trim():''),check.checked)
 msg.textContent='Received. Your proposal is private.';send.textContent='Sent'}
 catch{msg.textContent='Delivery unconfirmed. Keep a copy of your draft.';send.disabled=ta.disabled=contact.disabled=check.disabled=false}
 bottom()
 }
 bottom();ta.focus()
}
})()
