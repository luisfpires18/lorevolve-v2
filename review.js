const $=q=>document.querySelector(q),names={A:'V1 refined',B:'Premium editorial',C:'Modern workspace'},surfaces={overview:'Overview',catalogue:'Catalogue',profile:'Profile',editor:'Editor',plain:'No art'}
const directions={
 A:['V1 refined','Literata sets the pace. The book, world switcher and account share one rail. A trace of the cover carries through to the catalogue and article.','The rail costs some width. The result grid still fits 16 complete records at 1440 × 900.','An illustrated opening with direct access to Lore, entries and type filters.','A portrait, a type and a sentence distinguish each result. The first phone card starts 213 px higher than in the current build.','The full original sits above facts and backlinks. The main column stays reserved for prose, even as the workspace expands.','Save sits beside the draft state. One writing area replaces the repeated preview, with type fields and entry-only values alongside.'],
 B:['Premium editorial worldbuilding','Newsreader, a horizontal masthead and generous pictures give each record the feel of a published page.','Images get more room. Fewer entries fit and a small collection of illustrations must carry more of the design.','A two-page opening pairs the world description with its landscape. Management stays in a disclosure.','Wide illustrations sit above titles. Text-only records switch to italic titles and excerpts. Opening a record takes the reader into the article.','A large title and italic lead introduce a longer read. The portrait occupies nearly half the spread, with field values directly beneath.','The title becomes an editable heading. Formatting stays above the manuscript and Preview is available on request. The portrait anchors the field column.'],
 C:['Modern immersive workspace','IBM Plex Sans aligns controls and names. A compact rail leaves space for a working list beside a preview, with Literata reserved for reading.','The icon rail takes more learning. The side list competes with the article when a writer wants to concentrate.','The secondary rail becomes a type filter. A compact cover leaves room to open entries or start one straight from the overview.','A persistent selection ties the active row to its preview. Compare types and snippets down columns. On phones, open the selected row in a separate view.','The catalogue narrows to a searchable index. The current record stays highlighted as the article replaces the preview.','Keep the selected entry and its neighbors in view while editing. A switch with unsaved changes would need the existing draft protections.']
}
const tabs={design:'Directions',compare:'Compare',audit:'Visual audit',decision:'Recommendation'}
const opts={tab:tabs,d:names,s:surfaces,w:{1440:'1440 px',390:'390 px'},t:{dark:'Dark',light:'Light'},a:{account:'Crimson · Account',world:'Teal · Universe'},l:{...names,V1:'V1',V2:'V2',ref:'Reference'},r:{...names,V1:'V1',V2:'V2',ref:'Reference'},topic:Object.fromEntries([...audit.map(x=>x[0]),'Components & scope'].map((x,i)=>[i,x]))}
const initial={tab:'design',d:'A',s:'catalogue',w:'1440',t:'dark',a:'world',l:'A',r:'B',topic:'0'}
const state={...initial}
function read(){const p=new URLSearchParams(location.hash.slice(1));for(const k in initial)state[k]=Object.hasOwn(opts[k],p.get(k))?p.get(k):initial[k]}
const btn=(k,v,label,cls='')=>`<button class="${cls}" data-k="${k}" data-v="${v}" aria-pressed="${state[k]==v}">${label}</button>`
const group=(k,label,cls='group')=>`<div role="group" aria-label="${label}" class="${cls}">${Object.entries(opts[k]).sort(([i],[j])=>k==='w'?Number(j)-Number(i):0).map(([v,n])=>btn(k,v,k==='d'?`<b>${v}</b>${n}`:k==='a'?`<i class="swatch ${v}"></i>${n}`:n)).join('')}</div>`
const select=(k,obj,label,cls='')=>`<select class="${cls}" aria-label="${label}" data-k="${k}">${Object.entries(obj).map(([v,n])=>`<option value="${v}" ${state[k]==v?'selected':''}>${n}</option>`).join('')}</select>`
const settings=()=>`<div class="settings">${group('s','Screen')+group('w','Viewport')+group('t','Mode')+group('a','Accent')}</div>`
function frame(src,label){
 const phone=/mobile|390/.test(src)
 const m=state.tab==='audit'&&showMarks&&marks[src.split('.')[0]]
 const [x,y,width,height,desc]=m||[]
 const call=m?'<span class="mark" data-rect="'+[x,y,width,height].join(',')+'"></span>':''
 return `<figure class="frame ${phone?'phonepic':''}"><div class="legend"><span>${label}</span><a href="${src}" target="_blank" rel="noopener" aria-label="Original image, ${label}">Original ↗</a></div><button class="picture" data-src="${src}" aria-label="Inspect ${label}"><img src="${src}" alt="${label}">${call}</button>${m?'<div class="flag">'+desc+'</div>':''}</figure>`
}
const historyNames={'installed':'M4 · Installed Chrome before #81','catalogue-light-768':'#81 · Tablet','catalogue-dark-1440':'#81 · Desktop','catalogue-light-1920':'#81 · Wide desktop','ai-Approve':'#81 · Deployed dev screenshot','v1-cards':'M4 · Isolated V1 cards',conflict:'M4 · Local conflict before #81','forgot-390-light':'M2 · Local recovery','approved-cover':'M3 · Local overview',filters:'#81 · Local filters'}
function evidence(path){
 const [folder,id]=path.split('/'),label={legacy:'V1 · Local client fixture',current:'V2 · Local build',approved:'Approved concept'}[folder]
 const title=id.replaceAll(/[_-]/g,' ').replace('dark 390','phone').replace('art','art')
 return frame(path+'.png',historyNames[id]&&folder==='history'?historyNames[id]:folder==='approved'?label+(id==='profile'?' #52':' #53'):path==='current/installed'?'V2 · Installed Chrome, local':label+' · '+title)
}
function concept(d,s=state.s){
 const {w,t,a}=state
 return frame(`frames/${d}-${s}-${w}-${t}-${a}.webp`,`Concept ${d} · ${surfaces[s]} · ${w} px · ${opts.t[t]} · ${a==='world'?'Teal':'Crimson'}`)
}
function design(){
 const {d,s,w}=state,copy=directions[d]
 return group('d','Direction','flow')+settings()+`<div class="single ${w==='390'?'mobile':''}">${concept(d)}<aside><div><h1>${copy[0]}</h1><p>${copy[1]}</p><h2 class="minor">${surfaces[s]}</h2><p>${s==='plain'?'Vesper uses the full title and no illustration. The field group names each source type, with the keeper listed separately as an entry-only fact.':copy[3+Object.keys(surfaces).indexOf(s)]}</p></div><div class="note"><h2 class="minor">Trade-off</h2><p>${copy[2]}</p>${btn('tab','compare','Compare directions','action')}<p class="small note">Select an image to inspect the static concept. Change the accent to see the account default or the universe override.</p></div></aside></div>`
}
function compare(){
 const {s,w}=state,m=w==='390',pick={A:'A · V1 refined',B:'B · Premium editorial',C:'C · Modern workspace',V2:'V2 · Current build'}
 if(s==='plain')delete pick.V2
 if(s!=='plain'&&(!m||['profile','catalogue'].includes(s)))pick.V1='V1 · Legacy fixture'
 if(!m&&['profile','catalogue'].includes(s))pick.ref='Approved concept'
 if(!pick[state.l])state.l='A'
 if(!pick[state.r])state.r=state.l==='B'?'C':'B'
 function pane(k){
 const d=state[k],key=d==='V2'?'current/'+(s==='editor'?'edit':s)+(m?'-mobile':''):d==='V1'?'legacy/'+({editor:'article',overview:'shell'}[s]||s)+(m?'_dark_390':''):'approved/'+s
 return '<div>'+select(k,pick,k==='l'?'First frame':'Second frame')+(names[d]?concept(d):evidence(key))+'</div>'
 }
 return `<h1>Compare screens</h1><p>Choose a source above each image. Mode and accent apply to proposed concepts only. Original screenshots retain their captured appearance.</p>${settings()}<div class="pair ${m?'mobile':''}">${pane('l')+pane('r')}</div>`
}
function report(){
 const n=Number(state.topic),x=audit[n]
 const content=x?`<div class="line"><h1>${x[1]}</h1><label class="show"><input type="checkbox" id="marks" ${showMarks?"checked":""}>Show callouts</label></div><div class="finding"><p><b>What gets in the way</b>${x[2]}</p><p><b>Recommendation</b>${x[3]}</p></div><div class="pair">${x[4].split(' ').map(evidence).join('')}</div>`:`<h1>Components & scope</h1><p>The strongest reuse opportunities sit in the existing controls and route layouts. This review changes no components, schemas, tokens or baselines.</p>${reuse.map(([t,c,r])=>`<div class="reuse"><h2 class="minor">${t}</h2><p>${c}</p><p>${r}</p></div>`).join('')}<h2>Evidence boundaries</h2><p>V1 dev 6680801 ran locally with simulated API responses. V2 master 2e01a4c ran with disposable local storage. Both show the same core records with different supporting casts. Older screenshots carry their milestone labels. The #52 and #53 originals retain their illustrative branding and future destinations.</p><p>Playwright verified preview focus and dismissal, touch opening and desktop standalone launch. The visual review covers permission boundaries. Remote MCP behavior, mobile installation and production readiness remain outside this review.</p>`
 return `<div class="report"><div class="topics"><strong>First priority</strong>${Object.entries(opts.topic).map(([v,t])=>(v==='4'?'<strong>Supporting flows</strong>':'')+btn('topic',v,t)).join('')}</div><div>${select('topic',opts.topic,'Audit topic','sectionchoice')}${content}<div class="line note">${btn('topic',String((n+15)%16),'← Previous')+btn('topic',String((n+1)%16),'Next topic →')}</div></div></div>`
}
function decision(){
 return `<div class="decide"><h1>Original recommendation before approval</h1><p class="intro">A keeps the world in view and puts sixteen recognizable records on the desktop. B gives the Salt Archivist room for a larger portrait and an italic opening. Preserve A’s navigation around that reading layout.</p><div class="pair">${concept('A','catalogue')+concept('B','profile')}</div>
 ${[['Overview','A · V1 refined','The writer can reopen an entry without passing through settings. The cover and type counts serve different tasks.'],['Catalogue','A · V1 refined','Keep the four-column grid. Use C’s aligned type and excerpt columns for list mode, while retaining the existing modal preview.'],['Profile','B · Premium editorial','Use B’s reading scale and original picture proportions within A’s shell. If no picture exists, keep the facts and references, with no empty image well.'],['Editor','A · V1 refined','Keep explicit save, a separate picture action and a single draft beside the fields. C’s persistent index is useful for switching records but makes it easier to leave an unfinished draft.']].map(([t,d,s])=>`<div class="line"><h2 class="minor">${t}</h2><b>${d}</b><p>${s}</p></div>`).join('')}
 <h2 class="note">A + C approved</h2><p>The owner chose A’s visual language with C’s collection tools and the reversible Grid and List switch. <a href="A-C.html">Try the approved prototype</a> or <a href="delivery/index.html">inspect the implementation</a>.</p>${btn('tab','design','Review the directions','action')}</div>`
}
function render(){
 $('nav').innerHTML=Object.entries(tabs).map(([k,t])=>btn('tab',k,t)).join('')
 $('#work').innerHTML=({design,compare,audit:report,decision})[state.tab]()
 for(const mark of document.querySelectorAll('.mark')){
 const img=mark.previousElementSibling
 const place=()=>{const [x,y,w,h]=mark.dataset.rect.split(',').map(Number)
 mark.style.cssText='left:'+x/img.naturalWidth*100+'%;top:'+y/img.naturalHeight*100+'%;width:'+w/img.naturalWidth*100+'%;height:'+h/img.naturalHeight*100+'%'}
 if(img.complete&&img.naturalWidth)place()
 else img.addEventListener('load',place)
 }
 document.title='LorEvolve · '+tabs[state.tab]+' · '+(state.tab==='audit'?opts.topic[state.topic]:state.d+' '+surfaces[state.s])
}
function update(k,v){
 const reset=['tab','topic'].includes(k)
 if(v==='compare'&&state.tab==='design'){state.l=state.d;state.r=state.d==='A'?'B':'A'}
 state[k]=v
 render()
 history.pushState({},'', '#'+new URLSearchParams(state))
 const selector='[data-k="'+k+'"]'+(['l','r'].includes(k)||k==='topic'&&innerWidth<=920?'':'[data-v="'+v+'"]')
 const el=[...document.querySelectorAll(selector)].find(e=>e.offsetWidth)
 el?.focus({preventScroll:true})
 if(reset)scrollTo(0,0)
}
const dlg=$('dialog'),pan=$('.pan'),detail=$('#detail')
function zoom(full){pan.classList.toggle('full',full);$('#zoom').textContent=full?'Fit width':'Actual size';pan.scrollTo(0,0)}
document.addEventListener('click',e=>{
 const target=e.target.closest('button')
 if(target?.dataset.k)update(target.dataset.k,target.dataset.v)
 if(target?.dataset.src){$('#inspector').textContent=target.firstChild.alt;detail.alt=target.firstChild.alt;$('#original').href=detail.src=target.dataset.src;dlg.showModal();zoom(false)}
 if(target?.id==='zoom'||e.target===detail)zoom(!pan.classList.contains('full'))
 if(target?.id==='dismiss')dlg.close()
})
document.addEventListener('change',e=>{if(e.target.id==='marks'){showMarks=e.target.checked;render();document.querySelector("#marks").focus({preventScroll:true})}else if(e.target.dataset.k)update(e.target.dataset.k,e.target.value)})
window.onpopstate=()=>{read();render()}
read();render()
