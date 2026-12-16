const $=q=>document.querySelector(q);
const files=delivery.files;
const repo='https://github.com/luisfpires18/lorevolve-v2';
const commit=delivery.runs[0].commit;
const draft=delivery.version!=='final';
const pages={revisions:'Revisions',compare:'Compare',screens:'Screens',journeys:'Workflows',recordings:'Recordings',results:'Results'};
const subjects={catalogue:'Catalogue',preview:'List & preview',overview:'Overview',profile:'Article',editor:'Editor',plain:'Without art'};
const state={revision:'account',rw:matchMedia('(max-width:660px)').matches?390:2560,rt:'dark',tab:'compare',subject:'catalogue',width:1440,theme:'dark',left:'approval',full:false,screen:'catalogue',sw:1440,sm:'dark',item:'',movie:'keyboard'};
const icon={
catalogue:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
preview:'M3 4h18v16H3z M14 4v16 M6 8h5 M6 12h5 M6 16h5',
overview:'M3 10 12 3l9 7v11h-7v-7h-4v7H3z',
profile:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
editor:'m4 16 13-13 4 4L8 20l-5 1z M14 6l4 4',
plain:'M4 5h16M4 10h10M4 15h16M4 20h8',
zoom:'M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5',
desktop:'M2 4h20v13H2zM12 17v4M7 21h10',
phone:'M6 2h12v20H6z M11 19h2'};
const glyph=k=>icon[k]?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icon[k]+'"/></svg>':'';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const title=(name,text)=>'<div class="title"><h1>'+esc(name)+'</h1><p>'+text+'</p></div>';
const options=(key,data)=>Object.entries(data).map(([v,n])=>'<option value="'+esc(v)+'" '+(String(state[key])===v?'selected':'')+'>'+esc(n)+'</option>').join('');
const select=(key,label,data)=>'<select data-key="'+key+'" aria-label="'+label+'">'+options(key,data)+'</select>';
const button=(key,value,label,pic='')=>'<button data-key="'+key+'" data-value="'+esc(value)+'" aria-pressed="'+(String(state[key])===String(value))+'">'+glyph(pic)+esc(label)+'</button>';
const group=(key,label,data,style='group')=>'<div class="'+style+'" role="group" aria-label="'+label+'">'+Object.entries(data).map(([v,n])=>button(key,v,n,key==='subject'?v:key==='width'?v==='390'?'phone':'desktop':'')).join('')+'</div>';
function image(src,name,detail=''){
 if(!src)return '';
 return '<figure><div class="source"><strong>'+esc(name)+'</strong><span class="muted">'+esc(detail)+'</span><button aria-label="Inspect '+esc(name)+'" data-inspect="'+esc(src)+'" data-caption="'+esc(name)+'">'+glyph('zoom')+'Inspect</button></div><button class="photo" aria-label="Enlarge '+esc(name)+'" data-inspect="'+esc(src)+'" data-caption="'+esc(name)+'"><img alt="'+esc(name+' · '+detail)+'" src="'+esc(src)+'"></button></figure>';
}
const notes={
 catalogue:['How much fits?','Scan from the world name to the first row. Compare the number of complete records in view, then look for Vesper’s full title.','The shared rail keeps the universe sections accessible from every page. Browse by type from Overview or filter directly in Lore. The sample has 16 records, with a type symbol on the three that have no image.'],
 preview:['Keep your place','Compare how much of the list stays visible while Salt Archivist is open. Check the position of Open entry and the return path.','The approved inspector keeps the list alongside the record on desktop. On narrow screens the preview opens as a modal sheet. Escape returns focus to the selected record.'],
 overview:['Return to a world','Start from the cover and find the shortest path to Lore. Compare the visibility of the world switcher, account and current section.','The implementation opens the current universe on its own cover, with links to the catalogue and its populated types. All titles and images here come from a disposable fixture.'],
 profile:['Reading and reference','Follow the Rune of Tides mention and locate the incoming reference from Vesper. Check the portrait against the reading column.','On desktop, the original picture, type fields and incoming links share the side column. On phones the picture leads into the prose. The entry menu keeps destructive options out of the reading path.'],
 editor:['Writing and saving','Find Save entry, the active type and the Oath value without scrolling. Compare the height of the writing area.','The editor moves Save entry to the top. Field definitions and the live preview open on demand, leaving room for the description. Picture changes save separately.'],
 plain:['Read without artwork','Check how the title leads into prose when there is no illustration. Look at what happens to the space normally assigned to the image.','The concept removes Vesper’s artwork for this study. The local record is Glass Scribe, a short profession entry with no uploaded picture.']
};
const legacy={catalogue:'catalogue',preview:'catalogue',profile:'profile',editor:'edit',overview:'shell',plain:'article'};
const original={catalogue:'catalogue-art',preview:'preview',profile:'profile',editor:'edit',overview:'overview',plain:'profile-no-art'};
const changes={
 account:['Account profile','The portrait sits in the middle of the Saltmere banner. The name and email stay together, with a pencil beside the name. The tabs and dividing line are gone.'],
 avatar:['Uploaded picture','The camera opens the existing photo picker. A saved crop appears here and in the account menu. This example uses a fictional portrait.','account'],
 'edit-name':['Edit name','Choose the pencil to edit your name in place. Escape cancels the edit and returns focus to the pencil.','account'],
 password:['Password','The password form expands below the profile. A saved link to the form still works.'],
 appearance:['Appearance','Open Appearance to see the same theme and accent controls as in quick settings. The profile stays visible above them.'],
 universes:['My Universes','The title and creation action share one row. Search, sorting and the layout switch sit directly above the worlds. Account actions live in the header.'],
 'universes-list':['Universe list','Switch to compact rows without losing the search or sort order.','universes'],
 'universes-search':['Universe search','Find a universe by name or by a phrase from its description.','universes'],
 'universes-no-results':['No matching worlds','An unmatched search keeps the toolbar available.','universes'],
 'new-universe':['Create another universe','New universe opens a focused form. Escape closes it and returns focus to the button.','universes'],
 'first-world':['First universe','The first name field stays visible until you have a world to search.'],
 'account-menu':['Account menu','The avatar and name open a short menu. Account profile opens My profile. Settings opens appearance controls.'],
 settings:['Quick settings','Compare the previous Account appearance page with the new dialog. Both paths use the same theme and accent preferences.'],
 overview:['Universe overview','The banner stays. Six equal cards link to the same destinations as the sidebar.'],
 'overview-empty':['Empty overview','The first action uses a button with the same styling as the other primary actions.'],
 'first-entry':['First entry','With a type already available, Create an entry opens the editor directly.'],
 'overview-empty-plain':['Without a cover','The name anchors the overview when the world has no uploaded artwork.'],
 lore:['Lore','Compare the title, count, refresh and creation controls with Types. Both screens use the same layout and view switch.'],
 types:['Types','Types now uses the full workspace. Grid and List both keep the hierarchy.'],
 'lore-list':['Lore list','Use List for compact rows. Grid brings the artwork back into focus.','lore'],
 'types-grid':['Types grid','Each card contains one branch, so inherited fields stay next to their parent type.','types'],
 'types-search':['Type search','Searching for Greatsword keeps Weapon and Sword visible. Clearing the search restores the previous branches.','types']
};
function revisions(){
 const {revision:k,rw,rt:t}=state;
 const account=['account','avatar','edit-name','password','appearance'].includes(k);
 const w=account&&rw===2560?1440:rw;
 const [name,note,prior=k]=changes[k];
 const suffix='-'+w+'-'+t;
 const key=(value)=>value==='overview'&&w===390?'overview-extended':value;
 const before=files['prior-'+key(prior)+suffix],after=files[account?k+suffix+'-world':'revised-'+key(k)+suffix];
 const choices=Object.fromEntries(Object.entries(changes).map(([v,[label]])=>[v,label]));
 return title('Review the revisions','Local application captures with disposable worlds. Select a screen, then use Inspect to see the details.')+
 '<div class="controls"><div class="mode">'+select('revision','Compare changes',choices)+'</div><div class="mode">'+group('rw','Viewport',{2560:'Desktop',390:'Phone'})+group('rt','Appearance',{dark:'Dark',light:'Light'})+'</div></div>'+
 '<p class="evidence revision-note">'+esc(note)+'</p><div class="pair'+(w===390?' phone':'')+'">'+image(before.src,'Before · '+changes[prior][0],w+' px · '+(account?'9b56c46':'f6f6f41'))+image(after.src,'Revised · '+name,w+' px · '+commit.slice(0,7))+'</div>';
}
function compare(){
 const {subject:s,width:w,theme:t}=state;
 const mobile=w===390;
 const hybrid=s==='catalogue'||s==='preview';
 let real=files[s+'-'+w+'-'+t+'-world'];
 if(!real&&draft)real=files['catalogue-'+w+'-'+t+'-world'];
 const a=hybrid&&t==='dark'?'approved/ac'+w+(s==='preview'?'list':'grid')+'.png':'../frames/A-'+s+'-'+w+'-'+t+'-world.webp';
 const label=hybrid&&t==='dark'?'Approved A + C':hybrid?'Direction A · light study':'Approved A';
 const refs={approval:[a,label,'Concept · '+w+' px']};
 if(!mobile||s!=='plain'){
 const older=t==='light'&&['catalogue','profile'].includes(s)&&!mobile?s+'-light':original[s]+(mobile?'-mobile':'');
 refs.previous=['../current/'+older+'.png','Before · #81','Local render · '+(older.includes('light')?'light':'dark')];
 }
 if(!mobile||['profile','catalogue'].includes(s)){
 const prior=mobile?s+'_dark_390':t==='light'&&['profile','catalogue'].includes(s)?s+'_light':legacy[s];
 refs.legacy=['../legacy/'+prior+'.png','V1 · dev','Isolated fixture'];
 }
 if(!refs[state.left]&&!['all','before'].includes(state.left))state.left='approval';
 const available=Object.fromEntries(Object.entries(refs).map(([k,v])=>[k,v[1]]));
 if(refs.legacy)available.all='V1 + approval + build';
 if(refs.previous)available.before='Before + approval + build';
 if(!available[state.left])state.left='approval';
 const sides=state.left==='all'?[refs.legacy,refs.approval]:state.left==='before'?[refs.previous,refs.approval]:[refs[state.left]];
 const live=[real?.src,draft?'Local study':'Implementation','Windows · '+w+' px · '+t];
 const [heading,focus,context]=notes[s];
 return title('Design comparison',draft?delivery.version==='pilot'?'Local integration pilot · '+commit.slice(0,7):'Working review · Local checks at different revisions':'Approved A + C and the implemented workspace at <a href="'+repo+'/commit/'+commit+'">'+commit.slice(0,7)+'</a>')+
 group('subject','Surface',subjects,'subnav')+
 '<div class="controls"><div class="mode">'+select('left','Compare the build with',available)+'</div><div class="mode">'+group('width','Viewport',{1440:'Desktop',390:'Phone'} )+(s==='preview'?'':group('theme','Appearance',{dark:'Dark',light:'Light'}))+'</div></div>'+
 '<div class="'+(sides.length===2?'trio':'pair')+(mobile?' phone':'')+'">'+[...sides,live].map(x=>image(...x)).join('')+'</div>'+
 '<div class="essay"><h2>'+esc(heading)+'</h2><p><strong>What to inspect</strong>'+esc(focus)+'</p><p><strong>Comparison notes</strong>'+esc(context)+'</p></div>';
}
const routes={'account-menu':'Account menu','settings-modal':'Quick settings','new-universe':'New universe',catalogue:'Catalogue',list:'Compact list',preview:'Quick preview',profile:'Salt Archivist',plain:'Glass Scribe',long:'Vesper',editor:'Edit entry',create:'New entry',types:'Type hierarchy',inheritance:'Inherited fields',chooser:'My Universes',overview:'Overview',settings:'Universe settings',connections:'MCP connections',changes:'AI Changes',account:'Account',appearance:'Appearance',password:'Password'};
const widths=[320,390,768,1024,1440,1920];
function menu(key,keyed){
 return select(key,'Select a screen',keyed)+'<aside aria-label="Screens">'+Object.entries(keyed).map(([k,v])=>button(key,k,v)).join('')+'</aside>';
}
function screens(){
 const keys=Object.fromEntries(Object.entries(routes).filter(([k])=>files[k+'-1440-dark-world']));
 const k=state.screen;
 const choices=widths.filter(w=>files[k+'-'+w+'-'+state.sm+'-world']);
 if(!choices.includes(state.sw))state.sw=1440;
 const r=files[k+'-'+state.sw+'-'+state.sm+'-world'];
 return title('Responsive screens','Local Windows renders · The operating system preference determines light or dark appearance.')+
 '<div class="split">'+menu('screen',keys)+'<div class="'+(state.sw<=390?'phone':'')+'"><div class="controls">'+group('sw','Width in pixels',Object.fromEntries(choices.map(w=>[w,w+' px'])))+group('sm','Appearance',{dark:'Dark',light:'Light'})+'</div>'+
 image(r.src,keys[k],r.width+' × '+r.height)+'<p class="evidence">Use Inspect for a full-resolution view. Narrow screens use touch emulation. The standalone desktop installation is in Workflows.</p></div></div>';
}
const descriptions={'universe-list':'Universe list','empty-universe':'Empty overview','type-search':'Search types',
 'installed':'Installed Chrome app','drawer':'Universe drawer','landscape':'Landscape phone','short-editor':'Short editor viewport','reflow-200':'Half-width reflow','pinch-200':'2× pinch zoom','preview-reduced':'Reduced motion','accent-teal':'Universe accent','accent-gold':'Account override','empty-lore':'Empty collection','filters':'Inherited filters','filters-phone':'Filters on phone','no-results':'No results','validation-error':'Field validation','pending-save':'Slow save','saved':'Saved name','failed-save':'Connection failure','conflict':'Concurrent edits','rejected':'Rejected change','review-pending':'Pending decision','review-partial':'Mixed batch result','consent-phone':'Phone consent','review-phone':'Phone review','trash-confirm':'Move to Trash','trash':'Trash','delete-confirm':'Permanent deletion prompt','restore':'Restore mapping','trash-empty':'After recovery',...Object.fromEntries(widths.map(w=>['dense-'+w,'Dense collection · '+w+' px']))};
function journeys(){
 const items=Object.fromEntries(Object.entries(descriptions).filter(([k])=>files[k]));
 for(const file of delivery.dev)items[file.key]='Dev · '+file.title;
 if(!items[state.item])state.item=Object.keys(items)[0];
 const k=state.item,r=files[k],remote=delivery.dev.some(f=>f.key===k);
 const text=remote?'Deployed dev workspace · disposable data':k==='installed'?'Chrome on Windows · standalone':k==='failed-save'?'Local application · simulated network failure':k==='short-editor'?'Emulated short viewport · no physical keyboard':k==='pinch-200'?'Chromium page scale set to 2×':'Local application · disposable fixtures';
 return title('Workflow evidence',text)+'<div class="split">'+menu('item',items)+'<div class="'+(r.width<=440?'phone':'')+'">'+image(r.src,items[k],r.width+' × '+r.height)+'</div></div>';
}
function movies(){
 const phone=state.movie==='touch', k=state.movie;
 return title('Interaction recordings',phone?'Open the drawer, switch views, search, preview and return.':'Watch keyboard focus through the preview and back to the catalogue.')+
 group('movie','Recording',{keyboard:'Desktop · keyboard',touch:'Phone · touch'},'subnav')+
 '<div class="pair'+(phone?' phone':'')+'">'+['before-'+k,k].map((id,i)=>'<figure><div class="caption"><strong>'+(i?'Implementation':'Before · #81')+'</strong><a href="'+files[id].src+'" download>Save clip</a></div><video controls playsinline preload="metadata" muted aria-label="'+(i?'After':'Before')+' '+k+'" src="'+files[id].src+'"></video></figure>').join('')+'</div><div class="controls"><button id="play">Play both from start</button><button id="pause">Pause both</button></div><p>Silent Playwright recordings use separate local sessions. The footage starts after authentication. The earlier capture contains twelve records and the updated fixture contains sixteen.</p>';
}
function release(){
 const docs=delivery.report?'<p class="evidence"><a href="'+esc(delivery.report)+'">Read the verification report</a></p>':'';
 const ci=delivery.ci?.length?'<p class="evidence"><a href="'+esc(delivery.ci[0].url)+'">Hosted dev verification</a><br><a href="report.md" download>Download the report</a></p>':'';
 const dev=delivery.dev.length?'<p class="evidence">The Workflows tab includes '+delivery.dev.length+' deployed dev captures with disposable fixtures.</p>':'';
 return docs+ci+dev;
}
function results(){
 const evidence=delivery.runs.map(r=>'<details open><summary>'+esc(r.mode)+' · '+r.commit.slice(0,7)+'</summary><dl><dt>Source</dt><dd><a href="'+repo+'/commit/'+r.commit+'">'+r.commit.slice(0,12)+'</a> · Local Windows Edge '+esc(r.browser)+'</dd><dt>Frames</dt><dd>'+r.frames+' recorded screens · '+r.axe+' axe scans · '+r.warnings+' flagged samples</dd>'+r.checks.filter(t=>t!=='complete').map(v=>'<dt>Verified</dt><dd>'+esc(typeof v==='string'?v:v.pwa?v.actions+' · Chrome '+v.pwa+' · '+v.w+' × '+v.h:v.scope?v.scope:'Account crimson '+v.account+' · universe teal '+v.world+' · account gold with universe overrides off '+v.ignoredWorld)+'</dd>').join('')+'</dl></details>').join('');
 return title('Verification record','Final acceptance is separate from the design decision on <a href="'+repo+'/issues/83">#83</a>.')+
 '<div class="split"><div><h2>Sources</h2><p class="evidence"><a href="'+repo+'/tree/c5085a4f9ebe827c83f0ebd9fd82e540e6ee32f9">Approved design package</a><br><a href="https://github.com/luisfpires18/lorevolve/tree/6680801b582ac0f8d5403a9a257aeefaa436da0e">V1 dev fixture source</a><br><a href="'+repo+'/pull/81">Previous workspace</a><br><a href="'+repo+'/issues/96">Implementation review</a></p>'+release()+'</div><div>'+evidence+
 '<p class="evidence">The local application used disposable accounts, simulated storage and generated artwork. All addresses in local captures are fictional. The V1 client used simulated API responses. The approved frames are static studies. Device dimensions and touch are browser simulations. The standalone check uses installed desktop Chrome.</p></div></div>'+(files.baselines?image(files.baselines.src,'Visual regression baselines','Linux · before and after'):'');
}
function render(){
 $('nav').innerHTML=Object.entries(pages).map(([k,n])=>'<a href="#'+k+'" '+(state.tab===k?'aria-current="page"':'')+'>'+n+'</a>').join('');
 if(state.subject==='preview')state.theme='dark';
 $('#work').innerHTML=({revisions,compare,screens,journeys,recordings:movies,results})[state.tab]();
}
function update(el){
 const k=el.dataset.key;const v=el.dataset.value??el.value;
 const scroll=$('aside')?.scrollTop||0;
 state[k]=['sw','width','rw'].includes(k)?Number(v):v;
 if(k==='revision')history.replaceState(null,'','#revisions/'+v);
 if(k==='screen')history.replaceState(null,'','#screens/'+v);
 render();
 const next=el.tagName==='SELECT'?$('[data-key="'+k+'"]'):$('[data-key="'+k+'"][data-value="'+v+'"]');
 next?.focus({preventScroll:true});if($('aside'))$('aside').scrollTop=scroll;
}
const dialog=$('dialog');
function zoom(){
 const full=$('.pan').classList.toggle('full');
 $('#zoom').textContent=full?'Fit to width':'Actual size';
 $('.pan').scrollTo(0,0);
}
document.addEventListener('change',ev=>{if(ev.target.matches('select[data-key]'))update(ev.target)});
document.addEventListener('click',ev=>{
 const el=ev.target.closest('button');
 if(el?.dataset.key)update(el);
 if(el?.dataset.inspect){
 $('#dialog-name').textContent=el.dataset.caption;
 $('.pan img').src=$('#raw').href=el.dataset.inspect;
 $('.pan img').alt=el.dataset.caption;
 if($('.pan').classList.contains('full'))zoom();
 dialog.showModal();$('.pan').scrollTo(0,0);
 }
 if(ev.target.matches('#zoom,.pan img'))zoom();
 if(el?.id==='dismiss')dialog.close();
 if(el?.id==='play')document.querySelectorAll('video').forEach(v=>{v.currentTime=0;void v.play()});
 if(el?.id==='pause')document.querySelectorAll('video').forEach(v=>v.pause());
});
function route(){
 const [tab,screen]=location.hash.slice(1).split('/');
 state.tab=Object.hasOwn(pages,tab)?tab:'compare';
 if(state.tab==='revisions'&&Object.hasOwn(changes,screen))state.revision=screen;
 if(state.tab==='screens'&&Object.hasOwn(routes,screen)&&files[screen+'-1440-dark-world'])state.screen=screen;
 render();window.scrollTo(0,0);
}
window.addEventListener('hashchange',()=>{route();$('#work').focus({preventScroll:true})});route();
