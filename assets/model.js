const aliases={
  "SC Cambuur-Leeuwarden": "Cambuur",
  "NEC": "Nijmegen",
  "Go Ahead Eagles": "Go Ahead Eagles",
  "PSV": "PSV Eindhoven",
  "AZ": "AZ Alkmaar",
  "Sparta Rotterdam": "Sparta Rotterdam",
  "FC Groningen": "Groningen",
  "PEC Zwolle": "Zwolle",
  "SC Heerenveen": "Heerenveen",
  "Telstar 1963": "Telstar",
  "Willem II Tilburg": "Willem II",
  "FC Utrecht": "Utrecht",
  "SBV Excelsior": "Excelsior",
  "Fortuna Sittard": "For Sittard",
  "ADO Den Haag": "Den Haag",
  "Feyenoord Rotterdam": "Feyenoord",
  "FC Twente '65": "Twente",
  "AFC Ajax": "Ajax",
  "GD Estoril Praia": "Estoril",
  "CS Marítimo": "Maritimo",
  "Vitória Guimarães": "Guimaraes",
  "CF Estrela da Amadora": "Estrela",
  "FC Porto": "Porto",
  "Moreirense FC": "Moreirense",
  "Gil Vicente FC": "Gil Vicente",
  "Sport Lisboa e Benfica": "Benfica",
  "CD Santa Clara": "Santa Clara",
  "Sporting Clube de Portugal": "Sp Lisbon",
  "FC Alverca": "Alverca",
  "Académico de Viseu FC": "Academico Viseu",
  "Rio Ave FC": "Rio Ave",
  "Sporting Clube de Braga": "Sp Braga",
  "CD Nacional": "Nacional",
  "FC Arouca": "Arouca",
  "FC Famalicão": "Famalicao",
  "Casa Pia AC": "Casa Pia",
  "Deportivo Alavés": "Alaves",
  "Sevilla FC": "Sevilla",
  "Real Racing Club de Santander": "Santander",
  "RCD Espanyol de Barcelona": "Espanol",
  "RC Deportivo La Coruña": "La Coruna",
  "Club Atlético de Madrid": "Ath Madrid",
  "Rayo Vallecano de Madrid": "Vallecano",
  "Real Betis Balompié": "Betis",
  "Athletic Club": "Ath Bilbao",
  "Valencia CF": "Valencia",
  "Getafe CF": "Getafe",
  "Elche CF": "Elche",
  "CA Osasuna": "Osasuna",
  "Málaga CF": "Malaga",
  "Real Madrid CF": "Real Madrid",
  "RC Celta de Vigo": "Celta",
  "FC Barcelona": "Barcelona",
  "Levante UD": "Levante",
  "Real Sociedad de Fútbol": "Sociedad",
  "Villarreal CF": "Villarreal",
  "Arsenal FC": "Arsenal",
  "Hull City AFC": "Hull",
  "Ipswich Town FC": "Ipswich",
  "Nottingham Forest FC": "Nott'm Forest",
  "Everton FC": "Everton",
  "Brentford FC": "Brentford",
  "Manchester City FC": "Man City",
  "Brighton & Hove Albion FC": "Brighton",
  "Newcastle United FC": "Newcastle",
  "Fulham FC": "Fulham",
  "Crystal Palace FC": "Crystal Palace",
  "Liverpool FC": "Liverpool",
  "AFC Bournemouth": "Bournemouth",
  "Coventry City FC": "Coventry",
  "Tottenham Hotspur FC": "Tottenham",
  "Sunderland AFC": "Sunderland",
  "Chelsea FC": "Chelsea",
  "Leeds United FC": "Leeds",
  "Manchester United FC": "Man United",
  "Aston Villa FC": "Aston Villa",
  "Olympique de Marseille": "Marseille",
  "Racing Club de Lens": "Lens",
  "Le Mans FC": "Le Mans",
  "ES Troyes AC": "Troyes",
  "OGC Nice": "Nice",
  "Toulouse FC": "Toulouse",
  "Angers SCO": "Angers",
  "Le Havre AC": "Le Havre",
  "Stade Rennais FC 1901": "Rennes",
  "Lille OSC": "Lille",
  "RC Strasbourg Alsace": "Strasbourg",
  "FC Lorient": "Lorient",
  "Olympique Lyonnais": "Lyon",
  "AJ Auxerre": "Auxerre",
  "Stade Brestois 29": "Brest",
  "Paris FC": "Paris FC",
  "AS Monaco FC": "Monaco",
  "Paris Saint-Germain FC": "Paris SG",
  "Udinese Calcio": "Udinese",
  "FC Internazionale Milano": "Inter",
  "Genoa CFC": "Genoa",
  "Parma Calcio 1913": "Parma",
  "Frosinone Calcio": "Frosinone",
  "Venezia FC": "Venezia",
  "Atalanta BC": "Atalanta",
  "Torino FC": "Torino",
  "Bologna FC 1909": "Bologna",
  "AS Roma": "Roma",
  "AC Milan": "Milan",
  "US Sassuolo Calcio": "Sassuolo",
  "AC Monza": "Monza",
  "ACF Fiorentina": "Fiorentina",
  "Juventus FC": "Juventus",
  "SSC Napoli": "Napoli",
  "SS Lazio": "Lazio",
  "Cagliari Calcio": "Cagliari",
  "US Lecce": "Lecce",
  "Como 1907": "Como",
  "FC Bayern München": "Bayern Munich",
  "RB Leipzig": "RB Leipzig",
  "1. FSV Mainz 05": "Mainz",
  "1. FC Union Berlin": "Union Berlin",
  "SV 07 Elversberg": "Elversberg",
  "1. FC Köln": "FC Koln",
  "Borussia Dortmund": "Dortmund",
  "SC Freiburg": "Freiburg",
  "FC Augsburg": "Augsburg",
  "VfB Stuttgart": "Stuttgart",
  "SV Werder Bremen": "Werder Bremen",
  "TSG 1899 Hoffenheim": "Hoffenheim",
  "Bayer 04 Leverkusen": "Leverkusen",
  "Borussia Mönchengladbach": "M'gladbach",
  "SC Paderborn 07": "Paderborn",
  "FC Schalke 04": "Schalke 04",
  "Hamburger SV": "Hamburg",
  "Eintracht Frankfurt": "Ein Frankfurt"
};
function poisson(rate){
 const p=[Math.exp(-rate)]
 for(let i=1;i<=16;i++)p.push(p[i-1]*rate/i)
 return p
}
const combo='1–4 1T + 1–4 2T'
function estimate(f,d){
 const l=d.leagues[f.league],a=l?.teams[f.home]?.[0],b=l?.teams[f.away]?.[1]
 if(!a||!b||[a,b].some(t=>t.n<6||t.venue<2||t.last>=f.date||Date.parse(f.date)-Date.parse(t.last)>35*86400000))return
 const avg=(l.base[0]+l.base[1])/2
 const rates=[a,b].map((t,i)=>{
   const other=i?a:b
   const weight=Math.min(t.n,other.n)/(Math.min(t.n,other.n)+(l.shrink||5))
   return l.base[i]*(1-weight+weight*(t.attack+other.defense)/(2*avg))
 })
 const markets=probabilities(rates,a,b)
 const oldRates=[a,b].map((t,i)=>{
   const other=i?a:b,n=Math.min(a.n,b.n),w=n/(n+5)
   return l.base[i]*(1-w+w*((t.baseline?.[0]??t.attack)+(other.baseline?.[1]??other.defense))/(2*avg))
 })
 const original=probabilities(oldRates,a,b)
 const prices=projectPrices(l.profile,f,a,b,markets)
 const id=[f.date,f.league,f.home,f.away].join('|')
 const home={...a,common:a.common||l.details?.[f.home]},away={...b,common:b.common||l.details?.[f.away]}
 const context=matchSignals(home,away,d.news?.[id],d.prices?.[id]||{})
 const rest=[a,b].map((t,i)=>(Date.parse(f.date)-Date.parse(context.teams[i].info?.previous?.day||t.last))/86400000)
 const tips=d.tips?.[id]||[]
 const standings=l.points?[l.points[f.home],l.points[f.away]]:null
 const nearby=standings?.every(Number.isFinite)&&Math.abs(standings[0]-standings[1])<=3
 const localNow=new Date().toLocaleString('sv-SE',{timeZone:'Europe/Rome'}).replace(' ','T')
 const lead=(Date.parse(f.date+'T'+f.time+'Z')-Date.parse(localNow+'Z'))/60000
 const late=lead>=0&&lead<=30&&context.teams.some(t=>!t.confirmed)
 const pending=[f.home,f.away].some((club,i)=>(d.latest?.[f.league+'|'+club]||'')>[a,b][i].last)
 const model={a:home,b:away,rates,markets,original,
   statsAt:Date.parse(l.checked),fortyAdjustment:d.fortyLearning?.adjustment,tipQuality:d.tipQuality,weightIndex:l.weightIndex||0,prices,context,rest,tips,pending,kick:f.time,late,standings,nearby}
 populateExtended(f,d,model,oldRates,id)
 return model
}
function probabilities(rates,a,b){
 const [h,v]=rates.map(poisson)
 let one=0,x=0,over=0
 h.forEach((p,i)=>v.forEach((q,j)=>{
   if(i>j)one+=p*q
   if(i===j)x+=p*q
   if(i+j>2)over+=p*q
 }))
 const goal=(1-h[0])*(1-v[0]),sum=rates[0]+rates[1],tot=poisson(sum)
 const markets={'1':one,X:x,'2':1-one-x,'1X':one+x,'X2':1-one,'12':1-x,'Over 2,5':over,'Under 2,5':1-over,Goal:goal,'No Goal':1-goal,
 'Under 1,5':tot[0]+tot[1],'Over 3,5':over-tot[3],'Over 1,5':1-tot[0]-tot[1],'Under 3,5':1-over+tot[3],'Multigol 2–4':tot[2]+tot[3]+tot[4]}
 if(Math.min(a.halves,b.halves)>=6){
   const share=(a.first+b.first+9)/(a.total+b.total+20)
   const range=r=>poisson(r).slice(1,5).reduce((s,p)=>s+p,0)
   markets[combo]=range(sum*share)*range(sum*(1-share))
 }
 return markets
}
// Treat market movement as evidence for sorting, never as betting volume.
const pairs=[['1','X','2'],['Over 1,5','Under 1,5'],['Over 2,5','Under 2,5'],['Over 3,5','Under 3,5'],['Goal','No Goal']]
function marketSignal(history,name){
 const raw=history[name]||[], last=raw.at(-1),price=last?.price
 const series=raw.filter(t=>t.source===last.source && t.time>=last.time-86400000 && t.time<=last.time)
 const first=series[0]?.price
 const change=series.length>1?price/first-1:null
 const group=pairs.find(g=>g.includes(name))
 function fair(t){
   if(!t||!group)return null
   const values=group.map(k=>history[k]?.find(r=>r.time===t.time&&r.source===t.source)?.price)
   if(!values.every(q=>q>1))return null
   return (1/t.price)/values.reduce((s,q)=>s+1/q,0)
 }
 const consensus=fair(last),start=fair(series[0])
 const normalized=consensus!=null&&start!=null
 const shift=change==null?null:normalized?consensus-start:1/price-1/first
 const fresh=!!price&&last.time>Date.now()-43200000&&last.time<=Date.now()
 const drop=fresh&&change<=-.02&&shift>=.01&&series.at(-2).price>=price
 return {name,series,price,first,consensus,normalized,change,shift,source:last?.source,fresh,drop,warning:shift!=null&&shift<-.025}
}
function normalizePlayer(s){
 return (s||'').normalize('NFD').toLowerCase().replace(/[^a-z0-9]/g,'')
}
function teamContext(news,i){
 const report=news?.preview?.teams[i], info=news?.espn?.teams[i]
 const confirmed=info?.confirmed, sheet=confirmed||report, prior=info?.previous
 const out=report?.out||[],doubt=report?.doubt||[]
 const absent=new Set(out.map(s=>normalizePlayer(s.split('(')[0])))
 const roster=new Set(sheet?.xi?.map(normalizePlayer))
 const scorer=info?.leaders?.find(p=>p.goals>0)
 const missing=scorer&&sheet?.xi&&(confirmed?!confirmed.ids.includes(scorer.id):
   ![scorer.surname,scorer.name].some(n=>roster.has(normalizePlayer(n))))
 const scorerOut=!!(scorer&&missing&&(confirmed||absent.has(normalizePlayer(scorer.surname))))
 const changed=confirmed&&prior?prior.ids.filter(id=>!confirmed.ids.includes(id)).length:null
 const conflict=!confirmed&&news?.check?.side===i&&sheet?.xi&&
    roster.has(normalizePlayer(news.check.player))!==news.check.starts
 const defensiveChanges=prior?.xi.filter((player,j)=>{
    if(!/^(G$|D|CB|CD|LB|RB|LCB|RCB|LWB|RWB)/.test(prior.roles[j]))return false
    if(confirmed)return !confirmed.ids.includes(prior.ids[j])
    const full=normalizePlayer(player)
    return sheet?.xi&&!Array.from(roster).some(n=>full.endsWith(n))
 })||[]
 const unavailable=prior?.xi.filter((player,j)=>{
    if(!/^(G$|D|CB|CD|LB|RB|LCB|RCB|LWB|RWB)/.test(prior.roles[j]))return false
    if(confirmed)return !confirmed.ids.includes(prior.ids[j])
    const full=normalizePlayer(player)
    return [...absent].some(n=>n.length>=4&&full.endsWith(n))
 })||[]
 const shape=sheet?.shape?.split('-').map(Number)
 const backFive=shape?.[0]===5
 return {defensiveChanges,conflict,report,info,confirmed,sheet,out,doubt,scorer,scorerOut,missing,changed,unavailable,backFive}
}
function matchSignals(a,b,news,history){
 const teams=[0,1].map(i=>teamContext(news,i))
 const recent=[a.common?.recent,b.common?.recent], split=[a.split,b.split]
 const paired=(list,fields)=>list.every(t=>fields.every(k=>Number.isFinite(t?.[k])))?
    list.reduce((s,t)=>s+fields.reduce((r,k)=>r+t[k],0),0)/2:null
 const recentX=paired(recent,['xg','xga']),venueX=paired(split,['xg','xga'])
 const shots=paired(recent,['sot','allowed']),volume=paired(recent,['shots','concededShots'])
 const goals=paired(recent,['gf','ga'])
 const over=marketSignal(history,'Over 2,5')
 const pace=[]
 if(goals>=3.2)pace.push('almeno 3,2 gol a partita nelle ultime cinque')
 if(recentX>=3.1)pace.push('almeno 3,1 xG complessivi recenti')
 if(venueX>=3.1)pace.push('almeno 3,1 xG nelle gare in casa e fuori')
 if(shots>=10||volume>=30)pace.push('molti tiri nelle ultime cinque')
 if(over.fresh&&over.consensus>=.57)pace.push('mercato orientato verso almeno tre gol')
 return {teams,recentX,venueX,shots,volume,goals,over,pace,news}
}
function assess(model,m,p){
 const {a,b,context:c}=model
 const {name,price,fresh,warning,drop}=m
 const gap=price?p-1/price:null
 const recentA=a.recentHits?.[name],recentB=b.recentHits?.[name]
 const feature=model.features?.[name],player=feature?.player
 const form=player?player.hits/player.starts:Number.isFinite(recentA+recentB)?(recentA+recentB)/10:null
 const local=(a.counts?.[name]+b.counts?.[name])/(a.venue+b.venue)
 const reasons=[],notes=[]
 const under=name.includes('Under'),over=name.includes('Over')
 if(feature){
   const sample=m.series.at(-1)
   if(!sample?.direct||sample.source!=='Betscanner'||!Number.isInteger(sample.providers)||sample.providers<2||
      !/^https:\/\/betscanner\.it\/calcio\/eventi\/[0-9]+-[a-z0-9-]+$/.test(sample.link)||
      sample.compared!==sample.time||sample.kick!==model.kick)
     reasons.push('Quota diretta confrontabile non disponibile')
   if(!player&&(!Number.isFinite(local)||form==null))reasons.push('Campione incompleto per questo mercato')
   if(player){
     if(!player.confirmed)reasons.push('Giocatore non confermato titolare')
     if(player.starts<5||player.matches<10)reasons.push('Storico individuale limitato')
     notes.push('Campione individuale di '+player.starts+' gare da titolare')
   }
   if(feature.delta!=null&&feature.delta<-.04)notes.push('Correlazione sfavorevole fra gli esiti')
 }
 const line25=name.endsWith('2,5')
 if(warning)reasons.push('Movimento di quota contrario')
 if(c){
   if(under){
     if(name.includes('Under 1,5'))reasons.push('Soglia stretta · solo analisi')
     if(line25)reasons.push('Under 2,5 in osservazione · campione di verifica insufficiente')
     if(c.pace.length>=2)reasons.push('Ritmo alto · '+c.pace.join(', '))
     if(c.over.drop)reasons.push('Quota Over 2,5 in ribasso')
     if(form==null||!Number.isFinite(local)||c.recentX==null)reasons.push('Dati insufficienti per valutare l’Under')
     else if(form<(line25 ? .6 : .7)||local<(line25 ? .55 : .65))reasons.push('Poche conferme tra ultime cinque e casa/trasferta')
     if(p<(line25 ? .57 : .68))reasons.push('Margine statistico ridotto per questa soglia')
     if(c.teams.some(t=>t.unavailable.length>=2))reasons.push('Difesa rimaneggiata rispetto all’ultima gara')
     else if(c.teams.some(t=>t.defensiveChanges.length>=2)&&c.recentX>=2.8)reasons.push('Almeno due possibili cambi difensivi con xG recenti elevati')
     if(c.recentX>=(line25?2.85:3.45)&&c.shots>=8.5)reasons.push('Occasioni e tiri in porta sconsigliano l’Under')
   }
   if((over||name==='Goal')&&form!=null&&form<.4)reasons.push('Esito poco frequente nelle ultime cinque')
   if((name==='Goal'||over)&&c.teams.every(t=>t.backFive))notes.push('Entrambe con difesa a cinque')
   if(c.teams.some(t=>t.changed>=5))notes.push('Almeno cinque cambi fra i titolari')
   if(c.teams.some(t=>t.sheet?.xi?.length!==11))notes.push('Formazioni incomplete')
   if(c.teams.some(t=>t.conflict))notes.push('Fonti discordanti su '+c.news.check.player)
   if(c.teams.some(t=>t.out.length>=5))notes.push('Numerose indisponibilità')
   c.teams.forEach((t,i)=>{
     if(!t.missing||t.conflict)return
     if(t.scorerOut&&(name==='Goal'||name==='Over 2,5'||name===String(i+1))){
       reasons.push(t.scorer.name+' fuori dall’undici')
     }else if(over||name==='Goal'||name===String(i+1)){
       notes.push(t.scorer.name+' non figura tra i titolari '+(t.confirmed?'pubblicati':'previsti'))
     }
   })
   if(over&&c.recentX!=null&&c.recentX<2.1&&c.goals<2.2)reasons.push('Produzione offensiva recente contenuta')
 }
 if((name==='Goal'||name.endsWith(' + Goal')||name.startsWith('Goal + '))&&[a,b].some(t=>{
   const recent=t.common?.results?.slice(-3)
   return recent?.length===3&&recent.every(g=>g[3]===0)
 }))reasons.push('Una squadra non segna da tre partite consecutive')
 if(model.late)reasons.push('Ultimi 30 minuti senza entrambe le distinte ufficiali')
 if(m.series.at(-1)?.kick&&model.kick!==m.series.at(-1).kick)reasons.push('Orario diverso dalla quota rilevata')
 if(model.pending)reasons.push('Risultati recenti ancora assenti dalle statistiche')
 const rating=grade(model,m,p,local,form,notes)
 const blocked=reasons.length>0
 const ok=fresh&&!blocked&&gap>=.04&&p>=.52&&gap<=.12
 return {...m,feature,p,gap,ok,blocked,reasons,notes,form,local,...rating,projection:model.prices?.[name]}
}
function select(model,history,filter){
 const picks=Object.entries(model.markets).map(([name,p])=>{
   const market=marketSignal(history,model.features?.[name]?.priceKey||name)
   return assess(model,{...market,name},p)
 })
 const pool=picks.filter(m=>marketMatch(m.name,filter))
 const rank=m=>m.merit+Math.min(.08,m.gap)*1.25
 const ranked=pool.filter(m=>m.fresh&&!m.blocked&&!m.mismatch&&m.vote.yes>=m.vote.no&&m.price>=1.15&&m.gap>=-.035&&m.p>=.52&&Math.abs(m.gap)<=.12).sort((a,b)=>rank(b)-rank(a))
 const fallback=pool.filter(m=>!m.price&&!m.blocked&&m.name!==combo&&Number.isFinite(m.local)&&m.p>=.52).sort((a,b)=>b.merit-a.merit)
 const top=ranked[0]||(!pool.some(m=>m.price)&&fallback[0])||(filter==='Tutti'?null:pool[0])
 return {picks,top}
}
// Reconstruct a pair of scoring rates from 1/2 and Over/Under 2.5 ratios.
// These prices are projections, never snapshots of current offers.
function solveRatio(lo,hi,fn,target){
 for(let i=0;i<20;i++){
   const mid=(lo+hi)/2
   if(fn(mid)<target)lo=mid
   else hi=mid
 }
 return (lo+hi)/2
}
function projectPrices(profile,f,a,b,markets){
 const home=profile?.teams[f.home],away=profile?.teams[f.away]
 if(!home||!away||Math.min(home[0],away[0])<6)return {}
 const balance=profile.base[0]+home[1]-away[1]
 const total=profile.base[1]+home[2]+away[2]
 const goals=solveRatio(.4,7,t=>Math.log(Math.exp(t)/(1+t+t*t/2)-1),total)
 const host=solveRatio(.01,goals-.01,h=>{
    const v=probabilities([h,goals-h],a,b)
    return Math.log(v['1']/v['2'])
 },balance)
 const historical=probabilities([host,goals-host],a,b)
 const result={}
 for(const [k,p] of Object.entries(markets)){
   const margin=profile.margin[['1','X','2','1X','12','X2'].includes(k)?0:1]
   const implied=(historical[k]*.8+p*.2)*margin
   if(implied>0&&implied<.996)result[k]=Math.round(100/implied)/100
 }
 return result
}

// Compare like markets. A score forecast never becomes a vote.
function opinions(tips,name){
 const contra={'1':['X','2','X2'],'X':['1','2','12'],'2':['1','X','1X'],'1X':['2'],'X2':['1'],'12':['X'],'Goal':['No Goal'],'No Goal':['Goal']}
 const other=name.split(' + ').flatMap(k=>contra[k]||(/^(Over|Under)/.test(k)?[k.replace(/^(Over|Under)/,x=>x==='Over'?'Under':'Over')]:[]))
 let yes=0,no=0
 for(const t of tips||[]){
   if(t.market===name)yes++
   // One incompatible condition rules out the entire combination.
   // Shared conditions alone do not count as a vote for a different market.
   else if(t.market?.split(' + ').some(part=>other.includes(part)))no++
 }
 return {yes,no,ratio:yes+no?yes/(yes+no):null}
}
function grade(model,m,p,local,form,notes){
 const c=model.context,vote=opinions(model.tips,m.name)
 const normal=m.fresh?m.consensus:null
 const market=normal??(m.fresh?1/m.price:null)
 const delta=market==null?null:p-market
 const mismatch=Math.abs(delta??0)>.10
 if(mismatch)notes.push('Scarto dal mercato oltre 10 punti')
 if(vote.no)notes.push('Parere contrario di '+vote.no+' esperti')
 const rest=model.rest||[]
 const short=rest.some(n=>n<3)
 if(model.nearby)notes.push('Squadre entro tre punti in campionato')
 if(short)notes.push('Meno di tre giorni tra le gare')
 const confirmed=c?.teams.every(t=>t.confirmed)
 const squad=c?.teams.every(t=>t.sheet?.xi?.length===11)
 const issue=c?.teams.some(t=>t.conflict||t.changed>=5||t.out.length>=5||t.missing)
 const factors=[
   [30,p],[20,Number.isFinite(local)?(local+(form??local))/2:form],
   [15,issue ? .32 : confirmed ? .68 : squad ? .5 : null],
   [15,market==null?null:market+Math.max(-.05,Math.min(.05,m.shift||0))],
   [10,vote.ratio],[10,rest.length?(short ? .35 : .5):null]
 ].filter(([,v])=>Number.isFinite(v))
 const merit=factors.reduce((s,[w,v])=>s+w*v,0)/factors.reduce((s,[w])=>s+w,0)
    -.4*Math.abs(delta??0)-.012*(notes.length-Number(!!model.nearby))
 return {merit,vote,mismatch,delta}
}
