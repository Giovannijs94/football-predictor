let performanceTarget='',recordFilters={target:'',day:'',status:'',band:'',scope:'official'},windowDays=0,periodMode='Giorno',metric='Singole'
const priceBand=q=>!q?'Senza quota':q<1.5?'< 1,50':q<2?'1,50 – 1,99':q<4?'2,00 – 3,99':q<10?'4,00 – 9,99':q<30?'10,00 – 29,99':'≥ 30'
const official=r=>!r.replay&&!r.variant
const statusClass=s=>['Vinta','Presa'].includes(s)?'good':s==='Persa'?'bad':'warn'
function groupBy(list,key){
 const map=new Map()
 for(const r of list){
   const label=key(r)
   if(!map.has(label))map.set(label,[])
   map.get(label).push(r)
 }
 return [...map]
}
function chooser(field,values,selected,label){
 return '<select aria-label="'+label+'" data-filter="'+field+'">'+values.map(([id,text])=>'<option value="'+esc(id)+'" '+(String(id)===String(selected)?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select>'
}
function targetFilter(key,selected){
 return chooser(key,[['','Tutti gli obiettivi'],...targets.map(t=>[t,'Quota '+t])],selected,'Obiettivo schedina')
}
function recap(r){
 const source=r.replay?'Ricostruzione':r.variant?'Aggiornamento':r.version
 return '<details data-live-key="'+esc(r.date+r.at+r.label+r.legs[0].id)+'" class="panel record"><summary><div class="row"><small>'+fmt(r.date)+' · '+esc(source)+'</small><b class="'+statusClass(r.status)+'">'+r.status+'</b></div>'+
 '<div class="row"><strong>'+esc(r.label)+'</strong><b>'+(r.q?'@ '+num(r.q):r.projected?'Stima '+num(r.projected):'Quota n.d.')+'</b></div></summary>'+
 (r.label==='Quota 40'?'<p><span class="riskBadge">Alto rischio</span> · '+r.legs.length+' eventi · probabilità iniziale '+num(100*r.legs.reduce((s,l)=>s*l.p,1))+'%</p>':'')+
 '<p>'+stampText(r.at)+(r.replay?' · <a target="_blank" rel="noopener" href="https://github.com/Giovannijs94/football-predictor/commit/'+esc(r.replay)+'">Commit di origine ↗</a>':'')+'</p>'+
 r.legs.map(l=>{
   const verdict=l.ok===true?'Presa':l.ok===false?'Persa':l.ok==='refund'?(l.state||'Rimborso'):l.state||'In attesa'
   return '<div class="resultLeg"><small>'+esc(l.id.split('|')[1])+' · '+(l.time||fmt(r.date))+'</small><div class="row"><b>'+esc(l.id.split('|').slice(2).join(' – '))+'</b><strong>'+(l.g?l.g.join('–'):l.stream?.score?.join('–')||'—')+'</strong></div>'+
   '<div class="row"><span>'+esc(l.text||l.market)+(l.q?' @ '+num(l.q):l.projected?' · stima '+num(l.projected):'')+'</span>'+legState(l)+'</div>'+
   (l.ht?'<small>Intervallo '+l.ht.join('–')+'</small>':'')+
   (l.feature&&!l.study?featureText(l.feature):'')+
   '<small>'+(l.p!=null?'Modello '+pct(l.p)+' · ':'')+esc(l.source||'')+(l.seen?' · '+localClock(l.seen):'')+'</small>'+
   (l.study?'<details><summary>Analisi alla pubblicazione</summary>'+studyView(l)+'</details>':'')+
   (l.audit?'<details><summary>Analisi dell’errore</summary>'+l.audit.lines.map(x=>'<p>'+esc(x)+'</p>').join('')+'</details>':'')+'</div>'
 }).join('')+'</details>'
}
function archiveView(){
 const f=recordFilters
 const list=records.filter(r=>r.category===historyType&&(f.scope==='all'||(f.scope==='official'?official(r):f.scope==='replay'?!!r.replay:!!r.variant&&!r.replay))&&
   (!f.target||r.label==='Quota '+f.target)&&(!f.day||f.day===r.date)&&(!f.status||r.status===f.status)&&(!f.band||priceBand(r.q)===f.band))
 const opts=(arr,title)=>[['',title],...arr.map(t=>[t,t])]
 return '<div class="ticketWrap"><div class="review">'+['Schedine','Singole','Esperti'].map(t=>'<button data-hist="'+t+'" aria-pressed="'+(historyType===t)+'">'+t+'</button>').join('')+'</div>'+
 '<div class="archiveFilters"><input type="date" aria-label="Data archivio" data-filter="day" value="'+esc(f.day)+'">'+
 chooser('scope',[['official','Prima uscita'],['updates','Aggiornamenti'],['replay','Ricostruzioni'],['all','Tutte le versioni']],f.scope,'Origine')+
 chooser('band',opts([1.2,1.8,2,5,12,40,null].map(priceBand),'Tutte le quote'),f.band,'Fascia quota')+
 chooser('status',opts(['Vinta','Persa','In corso','In attesa','Annullata','Rimborsata'],'Tutti gli esiti'),f.status,'Esito')+'</div>'+
 (historyType==='Schedine'?'<div class="bar40">'+targetFilter('target',f.target)+'</div>':'')+
 '<div class="row"><small>'+list.length+' elementi</small><button class="plain" data-unfilter="1">Azzera filtri</button></div>'+
 '<p>La prima uscita conserva ogni selezione originale. Le ricostruzioni dai commit e le varianti successive restano separate dal rendimento. Non sono recuperabili i filtri personali e le quote inserite sul dispositivo.</p>'+
 (list.length?list.map(recap).join(''):'<section class="health">Nessun elemento con questi filtri. '+(f.target==='40'?'Le prime uscite della Quota 40 partono dal 2 gennaio 2027, solo nelle giornate idonee.':'Per il 29 dicembre seleziona Ricostruzioni.')+'</section>')+'</div>'
}
function interval(date){
 if(periodMode==='Mese')return date.slice(0,7)
 if(periodMode==='Settimana')return shift(date,-((new Date(date).getUTCDay()+6)%7))
 return date
}
function scaleBar(v,color='mint'){
 return '<div class="scale"><i style="width:'+Math.min(100,Math.max(0,100*v))+'%;background:var(--'+color+')"></i></div>'
}
function groupsPanel(title,list,fn,chrono=false){
 const groups=groupBy(list,fn).map(([k,arr])=>[k,summaryOf(arr)]).filter(([,s])=>s.n)
 if(!groups.length)return ''
 if(!chrono)groups.sort((a,b)=>b[1].w/b[1].n-a[1].w/a[1].n)
 return '<section class="panel group"><h3>'+title+'</h3>'+groups.map(([k,s])=>'<div class="datum"><div class="row"><span>'+esc(k)+'</span><b>'+s.w+'/'+s.n+' · '+pct(s.w/s.n)+'</b></div>'+
 scaleBar(s.w/s.n)+(s.roi==null?'':'<small>ROI '+signed(s.roi)+'% su '+s.priced+'</small>')+'</div>').join('')+'</section>'
}
function calibration(list){
 const eligible=list.filter(r=>['Vinta','Persa'].includes(r.status)&&r.legs.every(l=>Number.isFinite(l.p)))
 if(!eligible.length)return '<p>Probabilità originali insufficienti per la calibrazione.</p>'
 const prob=r=>r.legs.reduce((p,l)=>p*l.p,1)
 const brier=eligible.reduce((a,r)=>a+(prob(r)-Number(r.status==='Vinta'))**2,0)/eligible.length
 return '<section class="panel group"><h3>Calibrazione</h3><p>Stima media in verde e frequenza reale in azzurro. Brier '+brier.toFixed(4).replace('.',',')+' su '+eligible.length+' previsioni. Più basso è meglio.</p>'+
 groupBy(eligible,r=>Math.min(9,Math.floor(prob(r)*10))).sort(([a],[b])=>a-b).map(([i,v])=>{
   const p=v.reduce((s,r)=>s+prob(r),0)/v.length,w=summaryOf(v).w
   return '<div class="datum"><div class="row"><span>'+i*10+'–'+(i+1)*10+'% · '+v.length+' casi</span><b>'+pct(p)+' / '+pct(w/v.length)+'</b></div>'+scaleBar(p)+scaleBar(w/v.length,'blue')+'</div>'
 }).join('')+'</section>'
}
function comparisonPanel(){
 const t=data?.learning
 if(!t?.test)return '<section class="health">Backtest in attesa di dati completi.</section>'
 const dec=x=>x==null?'—':x.toFixed(5).replace('.',',')
 return '<section class="panel compare"><div class="tag">Backtest · otto campionati</div><h2>Modello base e candidato</h2>'+
 '<p>Esperimento del '+fmt(t.month)+' · '+t.training+' gare di addestramento, '+t.validation+' di validazione e '+t.test+' di test dal '+fmt(t.testFrom)+' al '+fmt(shift(t.month,-1))+'. Intervallo indipendente dai filtri dello storico.</p>'+
 '<div class="kpis">'+[['Base',t.baseline],['Candidato',t.trial],['In uso',t.deployed]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+dec(v)+'</strong></div>').join('')+'</div>'+
 '<p>Validazione · '+dec(t.validationBase)+' → '+dec(t.validationNew)+'. Per cambiare pesi chiediamo una riduzione superiore a 0,001 e un campione minimo.</p>'+
 '<p>Brier medio su 1, X, 2, Over 2,5 e Goal. Più basso è meglio. Questo test misura le probabilità, non i profitti. '+(Object.values(t.leagues).some(l=>l.index)?'Pesi aggiornati dove la validazione lo consente.':'La validazione non giustifica nuovi pesi. Versione base mantenuta.')+'</p>'+
 '<details><summary>Dettaglio per campionato</summary><p>Base → candidato · campione di test · pesi in uso</p>'+Object.entries(t.leagues).map(([k,l])=>'<p><b>'+esc(k)+'</b> · '+l.n+' gare<br>'+dec(l.old)+' → '+dec(l.trial)+' · '+(l.index?'profilo '+l.index:'base')+'</p>').join('')+'<p>La selezione usa solo gare precedenti alla giornata simulata. Il test finale non decide la promozione. Quote, formazioni e notizie storiche incomplete sono escluse dal test.</p></details></section>'
}
function fortyPerformance(slips){
 const fit=data?.fortyLearning,wide=data?.learning?.wideTest
 const events=slips.flatMap(r=>r.legs.filter(l=>typeof l.ok==='boolean').map(l=>({date:r.date,label:l.market,legs:[l],q:l.q,
   status:l.ok?'Vinta':'Persa',profit:null})))
 const hits=summaryOf(events)
 const label=hits.n?hits.w+'/'+hits.n+' eventi corretti · '+pct(hits.w/hits.n):'In attesa dei risultati'
 const dec=n=>n==null?'—':n.toFixed(5).replace('.',',')
 return '<section class="panel"><div class="tag">Quota 40 · alto rischio</div><h3>'+label+'</h3>'+
 '<p>La multipla e i singoli eventi hanno conteggi separati. Sono inclusi soltanto gli esiti definiti delle prime pubblicazioni.</p>'+
 (fit?'<p>Verifica mensile del punteggio · '+fit.training+' eventi di addestramento, '+fit.validation+' di validazione, '+fit.test+' di test. '+(fit.promoted?'Correzione attiva sulla graduatoria.':'Nessuna correzione aggiuntiva attiva.')+'</p>'+
 '<p>Per correggere il punteggio servono almeno 120 eventi di addestramento, 50 di validazione e un miglioramento Brier superiore a 0,001. La probabilità esposta resta quella del modello.</p>':'')+
 (wide?.n?'<details><summary>Test statistico · 12 mercati su '+wide.n+' partite</summary><p>Ultimi 21 giorni del mese precedente, almeno 10 gare pregresse per squadra. Brier medio '+dec(wide.active)+'. La simulazione riguarda le probabilità dei mercati. Non misura il rendimento di multiple mai pubblicate.</p>'+
 Object.entries(wide.markets).map(([m,b])=>'<div class="stateLine"><span>'+esc(m)+'</span><span>'+dec(b)+'</span></div>').join('')+'</details>':'')+'</section>'+
 (hits.n?'<div class="grid">'+groupsPanel('Eventi per campionato',events,r=>r.legs[0].id.split('|')[1])+groupsPanel('Eventi per mercato',events,r=>r.label)+groupsPanel('Eventi per quota',events,r=>priceBand(r.q))+calibration(events)+'</div>':'')
}
function familyStats(list){
 const legs=[...new Map(list.flatMap(r=>r.legs).filter(l=>l.feature||marketGroup(l.market)).map(l=>[l.id+l.market,l])).values()]
 const items=legs.filter(l=>typeof l.ok==='boolean').map(l=>({label:l.feature?.group||marketGroup(l.market),status:l.ok?'Vinta':'Persa',profit:l.q>1?(l.ok?l.q-1:-1):null}))
 return '<section class="panel"><div class="tag">Combo e mercati estesi</div><p>'+items.length+' esiti verificati su '+legs.length+' selezioni distinte. Ogni incontro e mercato si conta una volta. Rendimento simulato per esito.</p>'+
 (items.length?groupBy(items,r=>r.label).map(([k,rs])=>'<div class="stateLine"><b>'+esc(k)+'</b><span>'+scoreLine(summaryOf(rs))+'</span></div>').join(''):'<small>In attesa di risultati definitivi per queste selezioni.</small>')+'</section>'
}
function performanceView(){
 const scope=records.filter(r=>official(r)&&r.category!=='Esperti'&&r.date<=today()&&(!windowDays||r.date>=shift(today(),1-windowDays)))
 const singles=scope.filter(r=>r.category==='Singole'),slips=scope.filter(r=>r.category==='Schedine'&&(!performanceTarget||metric==='Singole'||r.label==='Quota '+performanceTarget))
 const s=summaryOf(singles),t=summaryOf(slips),chosen=metric==='Singole'?singles:slips
 const legMap=new Map()
 for(const r of (metric==='Schedine'&&performanceTarget?slips:scope))for(const l of r.legs)if(l.audit)legMap.set(l.id+l.market,l)
 const tags=groupBy([...legMap.values()].flatMap(l=>l.audit.tags),k=>k).sort((a,b)=>b[1].length-a[1].length)
 const btns=(arr,selected,k)=>'<div class="review">'+arr.map(x=>'<button data-'+k+'="'+x+'" aria-pressed="'+(x===selected)+'">'+x+'</button>').join('')+'</div>'
 return '<div class="dashboard"><div class="row"><div class="tag">Prime pubblicazioni</div>'+chooser('range',[[0,'Stagione'],[7,'7 giorni'],[30,'30 giorni'],[90,'90 giorni']],windowDays,'Periodo')+'</div>'+
 '<section class="panel heroStats"><div class="tag">Accuratezza singole</div><div class="big">'+(s.n?pct(s.w/s.n):'—')+'</div><p>'+singles.length+' singole · '+s.w+' corrette · '+(s.n-s.w)+' errate · '+(singles.length-s.n)+' altre</p>'+scaleBar(s.n?s.w/s.n:0)+
 '<div class="kpis"><div><small>Vinte'+(metric==='Schedine'&&performanceTarget?' · Q'+performanceTarget:'')+'</small><strong class="good">'+t.w+'</strong></div><div><small>Perse</small><strong class="bad">'+(t.n-t.w)+'</strong></div><div><small>ROI schedine</small><strong>'+(t.roi==null?'—':signed(t.roi)+'%')+'</strong></div></div><p>'+slips.length+' schedine · '+t.priced+' con quota valutate. ROI simulato a puntata unitaria. I campioni piccoli sono poco indicativi.</p></section>'+
 btns(['Singole','Schedine'],metric,'metric')+
 (metric==='Schedine'?'<div class="bar40"><b>Obiettivo</b>'+targetFilter('goal',performanceTarget)+'</div>':'')+
 (metric==='Schedine'&&performanceTarget==='40'?fortyPerformance(slips):'')+familyStats(chosen)+
 btns(['Giorno','Settimana','Mese'],periodMode,'unit')+
 '<p>'+scoreLine(summaryOf(chosen))+' · '+(metric==='Singole'?'Incluse le analisi manuali con un esito univoco.':'Le multiple con gare di campionati diversi sono classificate come miste.')+'</p>'+
 (!summaryOf(chosen).n?'<section class="health">Ancora nessun esito concluso per questo intervallo.</section>':'')+
 '<div class="grid">'+groupsPanel('Andamento'+(periodMode==='Settimana'?' · dal lunedì':''),chosen,r=>interval(r.date),true)+
 groupsPanel('Campionati',chosen,r=>{const leagues=[...new Set(r.legs.map(l=>l.id.split('|')[1]))];return leagues.length===1?leagues[0]:'Misti'})+
 groupsPanel(metric==='Singole'?'Mercati':'Obiettivi',chosen,r=>r.label)+groupsPanel('Fasce di quota',chosen,r=>priceBand(r.q))+
 groupsPanel('Versioni',chosen,r=>r.version)+calibration(chosen)+'</div>'+
 '<section class="panel"><div class="tag">Registro degli errori</div><h3>'+legMap.size+' selezioni errate distinte</h3><p>Singole e gambe delle multiple. Uno stesso errore può avere più segnali. Le associazioni non dimostrano causalità.</p>'+
 tags.map(([k,v])=>'<div class="datum"><div class="row"><span>'+esc(k)+'</span><strong>'+v.length+'</strong></div>'+scaleBar(v.length/legMap.size,'red')+'</div>').join('')+
 '<button '+(metric==='Schedine'&&performanceTarget?'data-archive="all" data-goal="'+performanceTarget+'"':'data-tab="6"')+' class="wide">Consulta gli esiti in archivio</button></section>'+comparisonPanel()+'</div>'
}
document.addEventListener('change',e=>{
 const k=e.target.dataset.filter
 if(!k)return
 if(k==='range')windowDays=Number(e.target.value)
 else if(k==='goal')performanceTarget=e.target.value
 else recordFilters[k]=e.target.value
 render()
})
