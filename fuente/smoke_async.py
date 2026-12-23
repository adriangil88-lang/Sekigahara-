# Oráculo asíncrono (v35): API de GitHub SIMULADA (issues + comentarios) compartida por dos navegadores con tokens distintos.
import asyncio,json,os,re,sys,time
from playwright.async_api import async_playwright
URL=os.environ.get('APP','file:///home/claude/sek/build/sekigahara_app.html')
REPO='demo/sekigahara-test'; TOK={'tokA':'userA','tokB':'userB'}
ISS=[]; 
CORS={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-expose-headers':'ETag'}
async def handler(route):
    req=route.request; u=req.url.split('api.github.com')[1]; m=req.method
    if m=='OPTIONS': return await route.fulfill(status=204,headers=CORS)
    auth=(req.headers.get('authorization') or '').replace('Bearer ',''); me=TOK.get(auth)
    def J(o,st=200): return route.fulfill(status=st,headers=dict(CORS,**{'content-type':'application/json'}),body=json.dumps(o))
    if not me: return await J({'message':'Bad credentials'},401)
    path=u.split('?')[0]
    if path=='/user': return await J({'login':me})
    if path=='/repos/%s/issues'%REPO and m=='POST':
        b=json.loads(req.post_data); n=len(ISS)+1; ISS.append({'number':n,'title':b['title'],'body':b['body'],'state':'open','updated_at':'2026-12-23T00:00:00Z','comments':[]}); return await J({'number':n},201)
    if path=='/repos/%s/issues'%REPO and m=='GET': return await J([{k:v for k,v in i.items() if k!='comments'} for i in ISS if i['state']=='open'])
    g=re.match(r'/repos/%s/issues/(\d+)(/comments)?$'%re.escape(REPO),path)
    if g:
        i=ISS[int(g.group(1))-1]
        if g.group(2):
            if m=='POST': i['comments'].append({'body':json.loads(req.post_data)['body'],'user':{'login':me}}); return await J({},201)
            q=re.search(r'[?&]page=(\d+)',u); pg=int(q.group(1)) if q else 1; return await J(i['comments'][(pg-1)*100:pg*100])
        if m=='PATCH': i.update(json.loads(req.post_data)); return await J({})
    return await J({'message':'Not Found'},404)
STEP='''()=>{const S=window.__S;const m=[...document.querySelectorAll('#modals .mback')];
 if(S.over)return 'over';
 if(m.length){const top=m[m.length-1];const cw=[...top.querySelectorAll('.cwrap:not(.dim)')];cw.forEach(c=>{if(Math.random()<.4)c.click()});
  const bt=[...top.querySelectorAll('button.btn:not(:disabled)')].filter(b=>!/Deshacer|Repetir|Cancelar|Volver/.test(b.textContent)||0);
  const pool=bt.length?bt:[...top.querySelectorAll('button.btn:not(:disabled)')];
  const p=pool[Math.floor(Math.random()*pool.length)];if(p){p.click();return 'm:'+p.textContent.slice(0,20)}return 'nobtn'}
 if(S.pendingTap){const bs=[...document.querySelectorAll('#actbar button:not(:disabled)')];const rings=window.__rings?window.__rings():[];
  if(bs.length&&(Math.random()<.5||!rings.length))bs[Math.floor(Math.random()*bs.length)].click();else if(rings.length)S.pendingTap(rings[Math.floor(Math.random()*rings.length)]);return 't'}
 return 'idle'}'''
async def main():
    bad=0
    def c(n,x):
        nonlocal bad
        print(('OK   ' if x else 'FALLO ')+n); bad+=(not x)
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
        pgs={}; errs=[]
        for tok,login in TOK.items():
            ctx=await b.new_context(viewport={'width':430,'height':900}); await ctx.route('https://api.github.com/**',handler)
            await ctx.add_init_script("localStorage.setItem('seki_cloud',JSON.stringify({token:'%s',repo:'%s',login:'%s'}))"%(tok,REPO,login))
            pg=await ctx.new_page(); pg.on('pageerror',lambda e: errs.append(str(e))); await pg.goto(URL); await pg.wait_for_timeout(900); pgs[login]=pg
        A,B=pgs['userA'],pgs['userB']
        g=await A.evaluate("window.SekiX._cloud.createGame(1,'userB').then(g=>JSON.stringify(g))"); g=json.loads(g)
        await A.evaluate("document.getElementById('menu').style.display='none';window.SekiX._cloud.openGame(%s)"%json.dumps(g))
        lst=await B.evaluate("window.SekiX._cloud.listGames().then(l=>JSON.stringify(l.map(x=>({n:x.n,h:x.h}))))"); lst=json.loads(lst)
        c('B ve la partida creada por A',len(lst)==1 and lst[0]['h']['host']=='userA' and lst[0]['h']['guest']=='userB')
        await B.evaluate("document.getElementById('menu').style.display='none';window.SekiX._cloud.openGame(%s)"%json.dumps(lst[0]))
        await A.wait_for_function('window.__S&&window.__S.g',timeout=20000); await B.wait_for_function('window.__S&&window.__S.g',timeout=20000)
        sa=await A.evaluate('window.__S.human'); sb=await B.evaluate('window.__S.human'); c('bandos opuestos',sa==1-sb)
        t0=time.time(); n=0
        while time.time()-t0<float(os.environ.get('SECS','90')):
            for pg in (A,B):
                r=await pg.evaluate(STEP)
                await pg.evaluate("(()=>{const b=document.getElementById('xwchk');if(b&&b.offsetParent)b.click()})()")
            n+=1; await A.wait_for_timeout(40)
            if bad: break
        snap="()=>{const g=window.__S.g;return JSON.stringify({w:g.week,t:g.turn,v:[g.vp(0),g.vp(1)],b:g.blocks.map(x=>[x.id,x.loc,x.moved]).sort(),dead:g.dead})}"
        a=d=None; RL="window.__S.online.n+':'+window.__S.resp.length"
        t1=time.time()
        for k in range(400):
            if time.time()-t1>45: break
            await A.evaluate("(()=>{const b=document.getElementById('xwchk');if(b&&b.offsetParent)b.click()})()"); await B.evaluate("(()=>{const b=document.getElementById('xwchk');if(b&&b.offsetParent)b.click()})()")
            ra=await A.evaluate('window.__S.resp.length'); rb=await B.evaluate('window.__S.resp.length')
            if ra==rb:
                await A.wait_for_timeout(500); a=await A.evaluate(snap); d=await B.evaluate(snap)
                if a==d and (await A.evaluate('window.__S.resp.length'))==ra: break
            lag=A if ra<rb else B   # el que va por detrás sigue jugando para alcanzar al otro
            await lag.evaluate(STEP); await A.wait_for_timeout(30)
        print('   convergencia: respuestas',ra,rb); c('ambos alcanzan el mismo punto de la partida',ra==rb and a==d)
        for nm,pg in (('A',A),('B',B)): print('   ',nm,await pg.evaluate("JSON.stringify({resp:window.__S.resp.length,over:window.__S.over,wait:!!(window.__S.online&&window.__S.online.waiting),wn:window.__S.online&&window.__S.online.waiting&&window.__S.online.waiting.n,out:window.__S.online.out.length,week:window.__S.g.week,human:window.__S.human,xw:(document.getElementById('xwait')||{}).style&&document.getElementById('xwait').style.display})"))
        print('   COMENT',[x['body'][:120] for x in ISS[0]['comments']]); print('   A poll:',await A.evaluate("window.SekiX._cloud.api('/repos/%s/issues/1/comments?per_page=100&page=1').then(r=>JSON.stringify(r.json).slice(0,200)).catch(e=>'ERR '+e.message)"%REPO)); print('   entries:',await A.evaluate("window.SekiX._cloud.api('/repos/%s/issues/1/comments').then(r=>JSON.stringify(window.SekiX._cloud.entriesOf(r.json)))"%REPO))
        nc=len(ISS[0]['comments']); c('comentarios (tandas de jugadas) en el servidor simulado >=10',nc>=10); print('   comentarios:',nc,'pasos:',n)
        sides={json.loads(re.search(r'<!--SEKI (\{.*?\})-->',x['body']).group(1))['side'] for x in ISS[0]['comments']}; c('los dos bandos publicaron jugadas',sides=={0,1})
        c('estado idéntico en ambos tras jugar',a==d); c('sin errores de página',not errs)
        print('Asíncrono: %s'%('OK' if not bad else 'FALLOS'),errs[:2]); await b.close(); sys.exit(bad)
asyncio.run(main())
