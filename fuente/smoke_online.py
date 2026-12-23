# Oráculo online (v34): dos páginas Chromium, señalización manual real (ofertas/respuestas WebRTC), mismo motor y misma semilla
import asyncio,sys
from playwright.async_api import async_playwright
import os
URL=os.environ.get('APP','file:///home/claude/sek/build/sekigahara_app.html')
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
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--allow-loopback-in-peer-connection','--disable-features=WebRtcHideLocalIpsWithMdns'])
        ctx=await b.new_context(viewport={'width':1180,'height':820})
        H=await ctx.new_page(); G=await ctx.new_page(); errs=[]
        for pg in (H,G): pg.on('pageerror',lambda e: errs.append(str(e)))
        for pg in (H,G): await pg.goto(URL); await pg.wait_for_timeout(700)
        for pg in (H,G): await pg.evaluate("document.querySelectorAll('details').forEach(d=>d.open=true)")
        await H.click('text=Jugar online contra otra persona'); await H.click('text=Crear partida (soy el anfitri')
        await H.wait_for_selector('textarea[readonly]',timeout=20000)
        offer=await H.eval_on_selector('textarea[readonly]','e=>e.value')
        await G.click('text=Jugar online contra otra persona'); await G.click('text=Unirme con un código')
        await G.fill('textarea',offer); await G.click('text=Generar mi código de respuesta')
        await G.wait_for_selector('textarea[readonly]',timeout=20000)
        ans=await G.eval_on_selector('textarea[readonly]','e=>e.value')
        await H.fill('textarea:not([readonly])',ans); await H.click('text=Conectar')
        await H.wait_for_function('window.__S&&window.__S.g',timeout=30000); await G.wait_for_function('window.__S&&window.__S.g',timeout=30000)
        sh=await H.evaluate('({seed:window.__S.seed,human:window.__S.human,online:!!window.__S.online})')
        sg=await G.evaluate('({seed:window.__S.seed,human:window.__S.human,online:!!window.__S.online})')
        print('anfitrión',sh,'invitado',sg)
        bad=0
        def c(n,x):
            nonlocal bad
            print(('OK   ' if x else 'FALLO ')+n); bad+= (not x)
        c('misma semilla',sh['seed']==sg['seed']); c('bandos opuestos',sh['human']==1-sg['human']); c('ambos online',sh['online'] and sg['online'])
        import time; t0=time.time()
        for i in range(500):
            if time.time()-t0>60 or bad: break
            ra=await H.evaluate(STEP); rb=await G.evaluate(STEP); await H.wait_for_timeout(50)
            if ra=='over' or rb=='over': break
        snap="()=>{const g=window.__S.g;return JSON.stringify({w:g.week,t:g.turn,v:[g.vp(0),g.vp(1)],b:g.blocks.map(x=>[x.id,x.loc,x.moved]).sort(),dead:g.dead})}"
        a=d=None
        for k in range(30):
            await H.wait_for_timeout(300); a=await H.evaluate(snap); d=await G.evaluate(snap)
            if a==d: break
        prog=await H.evaluate('window.__S.resp.length')
        c('hubo jugadas reales (respuestas >20)',prog>20)
        c('estado idéntico en ambos dispositivos tras jugar',a==d)
        c('sin errores de página',not errs)
        print('Online: %s'%('OK' if not bad else 'FALLOS'),errs[:2]); await b.close(); sys.exit(bad)
asyncio.run(main())
