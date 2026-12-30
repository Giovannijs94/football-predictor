const fs=require('node:fs'),vm=require('node:vm')
const data=JSON.parse(fs.readFileSync(0,'utf8'))
const read=p=>JSON.parse(fs.readFileSync('data/'+p+'.json','utf8'))
const zone={timeZone:'Europe/Rome'}
const now=new Date(),day=now.toLocaleDateString('sv-SE',zone)
const clock=now.toLocaleTimeString('it-IT',{...zone,hour:'2-digit',minute:'2-digit'})
const openGame=f=>!f.closed&&!f.done&&f.date===day&&f.time>clock
const code=['model','history','tickets'].map(p=>fs.readFileSync('assets/'+p+'.js','utf8')).join('\n')
const result=vm.runInNewContext(code+`
const games=schedule(read('fixtures'),read('italy-fixtures'),data,manual)
prepareData(data,manual,games)
const rows=games.filter(openGame).map(f=>{
 const model=estimate(f,data)
 return {...f,model,...(model?select(model,data.prices?.[key(f)]||{},'Tutti'):{})}
})
const archive=data.archive||{}
if(!archive[day]&&!manual.archive?.[day]){
 const {best}=buildSlips(rows,'Tutti',false,new Set())
 const leg=(f,m)=>({id:key(f),market:m.name,q:m.price,p:m.p,source:m.source,seen:m.series.at(-1).time})
 const singles=rows.filter(f=>f.top?.fresh&&!f.top.mismatch).map(f=>leg(f,f.top))
 const slips={}
 for(const [t,b] of Object.entries(best))slips[t]=b.legs.map(l=>leg(rows[l.i],rows[l.i].picks[l.j]))
 if(singles.length||Object.keys(slips).length)archive[day]={at:now.toISOString(),singles,slips}
}
archive`,{data,manual:read('editorial'),day,read,openGame,now})
process.stdout.write(JSON.stringify(result))
