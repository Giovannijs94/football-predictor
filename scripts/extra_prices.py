"""Read the displayed price of each exact selection. No derived prices or substitute props."""
import os,re,shutil,time
from datetime import datetime
from team_news import norm,ROME

GROUPS=('1X2 + UNDER/OVER','DOPPIA CHANCE + UNDER/OVER','1X2 + GG/NG','DOPPIA CHANCE + MULTIGOL',
        'DOPPIA CHANCE + MULTIGOAL','GG/NG + UNDER/OVER','MULTIGOL CASA','MULTIGOL OSPITE',
        'MULTIGOL - 1° TEMPO','MULTIGOL - 2° TEMPO','MULTIGOL 1° TEMPO + 2° TEMPO','PARZIALE/FINALE',
        'MARCATORE','SEGNA O FA ASSIST','GOAL O ASSIST','GOL O ASSIST')
DC='(1X|12|X2)'
RANGES=('0-1','0-2','1-2','1-3','1-4','2-3','2-4')

def market(group,raw):
    s=' '.join(raw.upper().replace(',','.').replace('–','-').split())
    if group in ('1X2 + UNDER/OVER','DOPPIA CHANCE + UNDER/OVER'):
        m=re.fullmatch(('([1X2])' if group.startswith('1X2') else DC)+r' \+ (OVER|UNDER) ([123])\.5',s)
        if m:return f'{m[1]} + {m[2].title()} {m[3]},5'
    if group=='1X2 + GG/NG':
        m=re.fullmatch(r'([1X2]) \+ (GG|NG)',s)
        if m:return m[1]+(' + Goal' if m[2]=='GG' else ' + No Goal')
    if group in ('DOPPIA CHANCE + MULTIGOL','DOPPIA CHANCE + MULTIGOAL'):
        m=re.fullmatch(DC+r' \+ (?:MULTIGOL )?(1-3|1-4|2-4)',s)
        if m:return m[1]+' + Multigol '+m[2].replace('-','–')
    if group=='GG/NG + UNDER/OVER':
        m=re.fullmatch(r'GG \+ OVER ([23])\.5',s)
        if m:return 'Goal + Over '+m[1]+',5'
    if group in GROUPS[6:10] and s in RANGES:
        return 'Multigol '+('casa','trasferta','1T','2T')[GROUPS.index(group)-6]+' '+s.replace('-','–')
    if group=='MULTIGOL 1° TEMPO + 2° TEMPO' and s in ('1-4 + 1-4','1-4 1T + 1-4 2T'):return '1–4 1T + 1–4 2T'
    if group=='PARZIALE/FINALE':
        m=re.fullmatch('([1X2])[-/]([1X2])',s)
        if m:return 'PT/FT '+m[1]+'/'+m[2]
    if group in GROUPS[12:] and len(s)<=60 and re.fullmatch(r"[^\W\d_]+(?:[ '\-’][^\W\d_]+)+",s):
        return ('Marcatore · ' if group=='MARCATORE' else 'Gol o assist · ')+norm(s)

def displayed(group,lines):
    if not lines or lines[0]!=group or len(lines)%2!=1:return {}
    found={}; ambiguous=set()
    for label,price in zip(lines[1::2],lines[2::2]):
        key=market(group,label.strip())
        if not key or not re.fullmatch(r'\d{1,2}[.,]\d{1,3}',price):continue
        value=float(price.replace(',','.'))
        if key in found:ambiguous.add(key)
        if 1<value<100:found[key]=value
    return {k:q for k,q in found.items() if k not in ambiguous}

def read_visible(page,url,ev,dt,slug):
    from market_sources import details,embedded
    from playwright.sync_api import TimeoutError
    response=page.goto(url,wait_until='domcontentloaded',timeout=20000)
    if response.status in (403,429):raise PermissionError('Fonte non disponibile')
    if response.status!=200 or page.url!=url:return {}
    html=response.body().decode()
    if not details(html,ev,dt,slug):return {}
    block=next(embedded(html,'{"contentOnly":true,"sport":"football","eventId":'+str(ev['eventId'])+','))
    if block.get('isEventPast') is True:return {}
    counts={m['name']:m.get('providersCount',0) for m in block['markets']}
    page.wait_for_load_state('load',timeout=15000)
    label=page.get_by_text('Tutti',exact=True).first
    markets=page.locator('button[aria-expanded]').filter(has_text='1X2 +').first
    for _ in range(3):
        label.click(timeout=6500)
        try:
            markets.wait_for(timeout=2200)
            break
        except TimeoutError:continue
    if not markets.is_visible():return {}
    # Only open public accordions used by our model, never follow affiliate links.
    requested=[s for s in GROUPS if counts.get(s,0)>=2]
    page.evaluate("""keys=>{
      const buttons=[...document.querySelectorAll('button[aria-expanded]')]
      for(const key of keys){
        const b=buttons.find(b=>b.innerText.trim()===key)
        if(b?.getAttribute('aria-expanded')==='false')b.click()
      }
    }""",requested)
    read="""keys=>Object.fromEntries([...document.querySelectorAll('button[aria-expanded=true]')]
      .filter(b=>keys.includes(b.innerText.trim())).map(b=>[b.innerText.trim(),b.parentElement.innerText.split('\\n')]))"""
    result={}
    for _ in range(12):
        page.wait_for_timeout(500)
        rows=page.evaluate(read,requested)
        for group,lines in rows.items():
            for k,q in displayed(group,lines).items():result[k]=(q,counts[group])
        if rows and all(len(r)>2 for r in rows.values()) and result:break
    return result

def collect_offers(data,now,jobs,record,quick):
    from market_sources import SITE
    stamp=int(now.timestamp()*1000)
    prior=data.get('advanced',{}).get('events',{})
    cache={};queue=[]
    for key,(ev,dt,slug,path) in jobs.items():
        if (dt.date()-now.date()).days not in (0,1) or dt.timestamp()-now.timestamp()<300:continue
        ident='|'.join(key)
        prev=prior.get(ident,{})
        age=stamp-prev.get('at',0)
        if prev.get('path')==path and prev.get('kick')==dt.strftime('%H:%M'):
            cache[ident]=prev
            if 0<=age<(7200000 if prev.get('count') else 3600000):continue
        queue.append((dt.date(),prev.get('at',0),dt,key))
    info=data['advanced']={'events':cache,'tried':0,'failures':0}
    if not queue:return
    try:
        from playwright.sync_api import sync_playwright
        binary=os.getenv('FP_CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
        if not binary:raise RuntimeError('Browser assente')
        started=time.monotonic()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=binary,headless=True,env={k:os.environ[k] for k in ('PATH','HOME','LANG','TMPDIR') if k in os.environ})
            context=browser.new_context(timezone_id='Europe/Rome',locale='it-IT',service_workers='block')
            def allowed(route):
                r=route.request
                if r.url.startswith(SITE+'/') and (r.resource_type in ('document','script','stylesheet') or
                     (r.method=='POST' and r.url.startswith(SITE+'/calcio/eventi/'))):
                    route.continue_()
                else:route.abort()
            context.route('**/*',allowed)
            for _,_,dt,key in sorted(queue)[:4 if quick else 10]:
                if time.monotonic()-started>180:break
                ev,_,slug,path=jobs[key]
                if dt<=datetime.now(ROME):continue
                info['tried']+=1
                page=context.new_page()
                try:
                    items=read_visible(page,SITE+path,ev,dt,slug)
                    if dt<=datetime.now(ROME):continue
                    cache['|'.join(key)]=dict(path=path,kick=dt.strftime('%H:%M'),at=stamp,count=len(items))
                    if not items:info['failures']+=1
                    for k,(q,n) in items.items():
                        record(*key,k,q,'Betscanner',dt.strftime('%H:%M'),providers=n,compared=stamp,link=SITE+path,direct=True)
                except PermissionError:
                    info['failures']+=1
                    break
                except Exception as e:
                    info['failures']+=1
                    print('Mercati',str(e)[:140])
                    if info['failures']>=3:break
                finally:page.close()
            browser.close()
    except Exception as e:
        info['reason']='Confronto esteso non disponibile'
        print('Mercati estesi',str(e)[:140])
    print('Mercati estesi',info['tried'],info['failures'],sum(o['count'] for o in cache.values()))
