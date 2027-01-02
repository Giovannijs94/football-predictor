// Settlement and model use exactly the same predicates. Never combine the prices of dependent legs.
const families=['1X2 + Under/Over','Doppia chance + Under/Over','1X2 + Goal/No Goal','Doppia chance + Multigol','Goal + Over','Multigol casa','Multigol trasferta','Multigol 1T','Multigol 2T','Parziale / Finale','Marcatore','Gol o assist']
const marketGroup=k=>k.startsWith('PT/FT ')?families[9]:k.includes(' · ')?k.split(' · ')[0]:
  k.startsWith('Multigol ')?families.slice(5,9).find(s=>k.startsWith(s+' ')):
  k.startsWith('Goal + ')?families[4]:/^(1X|12|X2) \+/.test(k)?families[k.includes('Multigol')?3:1]:
  /^[1X2] \+/.test(k)?families[k.includes('Goal')?2:0]:null
const marketMatch=(k,filter)=>filter==='Tutti'||filter===k||filter===marketGroup(k)||
   (filter==='Combo'&&families.slice(0,5).includes(marketGroup(k)))
const sign=(a,b)=>a>b?'1':a<b?'2':'X'
const validScore=g=>Array.isArray(g)&&g.length===2&&g.every(v=>Number.isInteger(v)&&v>=0)
const intervalOk=(ht,g)=>validScore(ht)&&ht.every((v,i)=>v<=g[i])
function outcome(k,g,ht,players,player){
 if(!validScore(g)||typeof k!=='string')return null
 const [a,b]=g,w=sign(a,b),sum=a+b,half=intervalOk(ht,g)?ht[0]+ht[1]:null
 if(/^(1|2|X|12|1X|X2)$/.test(k))return k.includes(w)
 if(k==='Goal'||k==='No Goal')return (a*b>0)===(k==='Goal')
 if(k==='1 DNB'||k==='2 DNB')return w==='X'?'refund':w===k[0]
 if(/^(Over|Under) [123],5$/.test(k))return (sum>Number(k.split(' ')[1][0]))===(k[0]==='O')
 if(k==='1–4 1T + 1–4 2T')return half==null?null:half>=1&&half<=4&&sum-half>=1&&sum-half<=4
 if(k.includes(' + ')){
   const parts=k.split(' + ').map(p=>outcome(p,g,ht))
   return parts.length===2&&parts.every(v=>typeof v==='boolean')?parts.every(Boolean):null
 }
 let m=k.match(/^Multigol (?:(casa|trasferta|1T|2T) )?(\d)–(\d)$/)
 if(m){
   if(m[1]?.endsWith('T')&&half==null)return null
   const v=m[1]?({casa:a,trasferta:b,'1T':half,'2T':sum-half})[m[1]]:sum
   return v>=+m[2]&&v<=+m[3]
 }
 if(/^PT\/FT [1X2]\/[1X2]$/.test(k))return half==null?null:sign(...ht)===k[6]&&w===k[8]
 if(/^(Marcatore|Gol o assist) · /.test(k)){
   const line=players?.[player?.id]
   if(!validScore(line)||!player?.id||!k.endsWith(' · '+player.name))return null
   return line[0]>0||(k.startsWith('Gol o assist')&&line[1]>0)
 }
 return null
}
const comboKeys=[]
for(const result of ['1','X','2','1X','12','X2']){
 for(const v of ['Over','Under'])for(const n of [1,2,3])comboKeys.push(result+' + '+v+' '+n+',5')
 for(const v of result.length===1?['Goal','No Goal']:['Multigol 1–3','Multigol 1–4','Multigol 2–4'])comboKeys.push(result+' + '+v)
}
comboKeys.push('Goal + Over 2,5','Goal + Over 3,5')
const ranges=['0–1','0–2','1–2','1–3','1–4','2–3','2–4']
const sumRange=(p,r)=>p.slice(+r[0],+r[2]+1).reduce((s,n)=>s+n,0)
// Precompute mutually exclusive final-score cells once. Each combo is a union of those cells.
let jointGrid
function jointMarkets(rates,a,b){
 if(!jointGrid){
   jointGrid=[]
   for(let h=0;h<=16;h++)for(let v=0;v<=16;v++)
     jointGrid.push([h,v,comboKeys.filter(k=>outcome(k,[h,v]))])
 }
 const [home,away]=rates.map(poisson),probs={},total=poisson(rates[0]+rates[1])
 for(const [h,v,keys] of jointGrid){
   const mass=home[h]*away[v]
   for(const k of keys)probs[k]=(probs[k]||0)+mass
 }
 const dist=[home,away]
 if(Math.min(a.halves,b.halves)>=6&&[a,b].every(t=>Number.isFinite(t.total)&&t.first>=0&&t.first<=t.total)){
   const share=(a.first+b.first+9)/(a.total+b.total+20)
   dist.push(poisson((rates[0]+rates[1])*share),poisson((rates[0]+rates[1])*(1-share)))
   // The final sign depends on the first-half lead plus the second-half increment.
   const diff=fraction=>{
     const [h,v]=rates.map(x=>poisson(x*fraction)),pmf=new Map()
     h.forEach((p,i)=>v.forEach((q,j)=>pmf.set(i-j,(pmf.get(i-j)||0)+p*q)))
     return pmf
   }
   const second=diff(1-share)
   for(const [lead,p] of diff(share))for(const [change,q] of second){
     const key='PT/FT '+sign(lead,0)+'/'+sign(lead+change,0)
     probs[key]=(probs[key]||0)+p*q
   }
 }
 dist.forEach((v,i)=>{for(const r of ranges)probs[families[i+5]+' '+r]=sumRange(v,r)})
 return {probs,total}
}
function teamHistory(f,d,club,home){
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Rome'})
 const samples=Object.values(d.events||{}).filter(x=>x.league===f.league&&x.date<f.date&&
     x.date<today&&
     validScore(x.goals)&&(x.home===club||x.away===club)).sort((a,b)=>a.date.localeCompare(b.date))
 function orient(x){
   const mirror=(x.home===club)!==home
   return [x.goals,x.ht].map(g=>validScore(g)&&mirror?[g[1],g[0]]:g)
 }
 return {recent:samples.slice(-5).map(orient),venue:samples.filter(x=>(x.home===club)===home).map(orient)}
}
function populateExtended(f,d,model,oldRates,id){
 const {markets,original,a,b,rates,context}=model
 const {probs,total}=jointMarkets(rates,a,b)
 Object.assign(markets,probs)
 Object.assign(original,jointMarkets(oldRates,a,b).probs)
 model.features={}
 const samples=[teamHistory(f,d,f.home,true),teamHistory(f,d,f.away,false)]
 for(const [i,t] of [a,b].entries()){
   t.counts={...t.counts};t.recentHits={...t.recentHits}
   const measure=(k,list,n)=>{
     if(list.length!==n)return
     const hits=list.map(([g,ht])=>outcome(k,g,ht))
     if(hits.every(x=>typeof x==='boolean'))return hits.filter(Boolean).length
   }
   for(const k of [...Object.keys(probs),combo]){
     t.counts[k]=measure(k,samples[i].venue,t.venue)
     t.recentHits[k]=measure(k,samples[i].recent,5)
   }
 }
 for(const [k,p] of Object.entries(probs)){
   const info=model.features[k]={group:marketGroup(k)}
   if(!k.includes(' + ')&&!k.startsWith('PT/FT'))continue
   let x,y
   if(k.startsWith('PT/FT')){
     x=Object.entries(probs).reduce((s,[v,q])=>v.startsWith(k.slice(0,8))?s+q:s,0)
     y=markets[k[8]]
   }else{
     const [left,right]=k.split(' + ')
     x=markets[left];y=markets[right]??sumRange(total,right.slice(-3))
   }
   info.independent=x*y;info.delta=p-x*y
 }
 if(markets[combo])model.features[combo]={group:'Multigol per tempi'}
 const players=context.teams.flatMap((t,side)=>(t.info?.leaders||[]).map(u=>({...u,side})))
 for(const player of players){
   const t=context.teams[player.side],token=normalizePlayer(player.name)
   if(!token||!player.id||players.filter(u=>normalizePlayer(u.name)===token).length!==1)continue
   const starts=t.info.sample?.filter(r=>r.day<f.date&&validScore(r.starts?.[player.id]))||[]
   if(!Number.isInteger(player.matches)||player.matches<6||!Number.isInteger(player.goals))continue
   for(const group of families.slice(10)){
     const assist=group===families[11]
     if(assist&&!Number.isInteger(player.assists))continue
     const hits=starts.filter(r=>{const [g,a]=r.starts[player.id];return g>0||(assist&&a>0)}).length
     const total=player.goals+(assist?player.assists:0)
     // Smoothed occurrence per start. Without four starts we show season counts only in team news.
     if(starts.length<4||!total)continue
     const k=group+' · '+player.name
     markets[k]=(hits+1)/(starts.length+2)
     const identity={...player,starts:starts.length,hits,confirmed:!!t.confirmed?.ids?.includes(player.id)}
     model.features[k]={group,player:identity,priceKey:group+' · '+token}
   }
 }
}
function extraRisk(k){
 if(k.startsWith('PT/FT'))return 'Servono sia il segno all’intervallo sia quello finale'
 if(k.startsWith('Multigol'))return 'Basta uscire dall’intervallo indicato per perdere la selezione'
 if(k.includes(' + '))return 'Devono realizzarsi entrambe le condizioni nella stessa gara'
 if(k.includes(' · '))return 'Minutaggio e sostituzioni possono ridurre le occasioni del giocatore'
}
