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
 if(!a||!b||[a,b].some(t=>t.venue<2||t.last>=f.date||Date.parse(f.date)-Date.parse(t.last)>35*86400000))return
 const avg=(l.base[0]+l.base[1])/2
 const rates=[a,b].map((t,i)=>{
   const other=i?a:b
   const weight=Math.min(t.n,other.n)/(Math.min(t.n,other.n)+5)
   return l.base[i]*(1-weight+weight*(t.attack+other.defense)/(2*avg))
 })
 const markets=probabilities(rates,a,b)
 const prices=projectPrices(l.profile,f,a,b,markets)
 return {a,b,rates,markets,prices}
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
 'Over 1,5':1-tot[0]-tot[1],'Under 3,5':1-over+tot[3],'Multigol 2–4':tot[2]+tot[3]+tot[4]}
 if(Math.min(a.halves,b.halves)>=6){
   const share=(a.first+b.first+9)/(a.total+b.total+20)
   const range=r=>poisson(r).slice(1,5).reduce((s,p)=>s+p,0)
   markets[combo]=range(sum*share)*range(sum*(1-share))
 }
 return markets
}
function select(model,history,filter){
 const picks=Object.entries(model.markets).map(([name,p])=>{
   const series=history[name]||[],price=series.at(-1)?.price,first=series[0]?.price
   const shift=series.length>1?1/price-1/first:null
   const gap=price?p-1/price:null
   // Direction is a warning, never independent evidence of a win.
   const warning=shift!==null&&shift<-.025
   const ok=gap!==null&&gap>=.04&&!warning&&p>=.52&&gap<=.12&&series.at(-1).time>Date.now()-12*3600000
   const fresh=price && series.at(-1).time>Date.now()-43200000 && series.at(-1).time<=Date.now()
   return {source:series.at(-1)?.source,name,p,price,first,shift,gap,warning,ok,series,fresh,projection:model.prices?.[name]}
 })
 const pool=picks.filter(m=>filter==='Tutti'||filter===m.name)
 const ranked=pool.filter(m=>m.fresh&&!m.warning&&m.p>=.52&&Math.abs(m.gap)<=.12).sort((a,b)=>b.p-a.p)
 const fallback=pool.filter(m=>!m.price).sort((a,b)=>b.p-a.p)
 return {picks,top:ranked[0]||fallback[0]||pool.sort((a,b)=>b.p-a.p)[0]}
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
