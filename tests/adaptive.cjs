const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const read=p=>JSON.parse(fs.readFileSync('data/'+p+'.json'))
const {schedule,select,ledger,key,aggregateArchive,combineTips,summaryOf}=vm.runInNewContext(
 ['markets','model','history'].map(n=>fs.readFileSync('assets/'+n+'.js','utf8')).join('\n')+
 ';({schedule,select,ledger,key,aggregateArchive,combineTips,summaryOf})')
const m=read('editorial'),d=read('scout'),r=read('replays'),study=read('manual-analysis')
const archived=JSON.stringify(d.archive)
const g=schedule(read('fixtures'),read('italy-fixtures'),d,m)
const x=aggregateArchive(d,m,study,r)
const list=ledger(g,x.archive,combineTips(d,m),x.extra)
assert.equal(archived,JSON.stringify(d.archive))
const primary=list.filter(t=>!t.replay&&!t.variant&&t.date<='2026-12-30')
const singles=summaryOf(primary.filter(t=>t.category==='Singole'))
assert.equal(singles.n,14)
assert.equal(singles.w,11)
assert.equal(singles.priced,8)
assert.equal(primary.filter(t=>t.category==='Schedine'&&t.status==='Persa').length,3)
assert.equal(list.filter(t=>t.replay&&t.category==='Schedine').length,23)
assert.ok(list.filter(t=>t.projected).every(t=>t.profit===null))
const f={date:'2026-12-20',league:'L',home:'A',away:'B'}
function status(props,market='1'){
 return ledger([{...f,...props}],{test:{at:f.date,singles:[{id:key(f),market,q:1.55}]}},{})[0]
}
assert.equal(status({state:'Annullata'}).status,'Annullata')
assert.equal(status({state:'Rinviata'}).status,'In attesa')
assert.equal(status({state:'In corso'}).status,'In corso')
assert.equal(status({goals:[1,1],done:true},'1 DNB').profit,null)
assert.equal(status({goals:[1,1],ht:[1,0],done:true},'1–4 1T + 1–4 2T').status,'Vinta')
assert.ok(status({goals:[0,1],done:true,red:[1,0]}).legs[0].audit.tags.includes('Espulsioni'))
const side={n:12,venue:6,counts:{1:4},recentHits:{1:3}}
const model={kick:'18:00',a:side,b:side,markets:{'1':.69}}
const signal=(kick,time)=>select(model,{'1':[{kick,time,source:'Football-Data',price:1.43}]},'Tutti')
assert.ok(signal('18:00',Date.now()).top)
assert.equal(signal('19:00',Date.now()).top,null)
assert.equal(signal('18:00',Date.now()+10000).top,null)
assert.equal(signal('18:00',Date.now()-43200001).top,null)
const script=fs.readFileSync('scripts/update-data.mjs','utf8')
const epoch=vm.runInNewContext("const timezone='Europe/Rome';"+script.slice(script.indexOf('function unixTime'),script.indexOf('const fixtures ='))+';unixTime')
for(const [date,offset] of [['2027-01-01',1],['2027-05-01',2]]){
 const hour=Date.parse(date+'T20:00Z')/1000
 assert.equal(epoch(date+'T20:00:00','it.1.json'),hour-offset*3600)
 assert.equal(epoch(date+'T20:00:00','en.1.json'),hour-(offset-1)*3600)
}
console.log('Archivio, rinvii, esiti, orari stagionali e quote OK')
