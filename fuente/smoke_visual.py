# Prueba visual (v36): móvil vertical 390x844 y horizontal 844x390. Juega pulsando el primer botón disponible hasta ver combates y mide:
# ventanas dentro de pantalla, texto sin desbordar, ventanas arrastrables, errores de consola. El juego NO usa dados (tablas/Impacto), se anota.
import asyncio,sys,json
from playwright.async_api import async_playwright
URL='file:///home/claude/sek/build/sekigahara_app.html'
MEAS='''()=>{const out=[];const vw=innerWidth,vh=innerHeight;
document.querySelectorAll('.mbox').forEach(b=>{const r=b.getBoundingClientRect();if(r.width===0)return;
 const t=(b.querySelector('.mh')||{}).textContent||'';
 const fuera=r.left<-1||r.top<-1||r.right>vw+1||r.bottom>vh+1;
 const body=b.querySelector('.mbody');const scroll=body&&(body.scrollHeight>body.clientHeight+2)&&getComputedStyle(body).overflowY!=='visible'&&getComputedStyle(body).overflowY!=='hidden';
 let desb=0;b.querySelectorAll('*').forEach(e=>{const c=getComputedStyle(e);if(c.position==='fixed')return;const er=e.getBoundingClientRect();if(er.width&&(er.right>vw+2)&&!e.closest('.mbody[style*=overflow]'))desb++;});
 out.push({t:t.slice(0,40),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height),fuera,scroll,desb});});
return out}'''
async def run(p,vw,vh):
    b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
    pg=await (await b.new_context(viewport={'width':vw,'height':vh},has_touch=False)).new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('pageerror '+str(e)[:120])); pg.on('console',lambda m: errs.append('console.error '+m.text[:120]) if m.type=='error' else None)
    await pg.goto(URL); await pg.wait_for_timeout(800); await pg.click('#start'); await pg.wait_for_timeout(2500)
    vistas={};mal=[];drag=None;combates=0;pasos=0
    for i in range(int(__import__('os').environ.get('PASOS','150'))):
        pasos+=1
        m=await pg.evaluate(MEAS)
        for w in m:
            k=w['t']; vistas[k]=vistas.get(k,0)+1
            if (w['fuera'] and drag is None) or w['desb']: mal.append(w)
            if re_comb(k): combates+=1
        if m and drag is None:
            h=await pg.query_selector('.mbox .mh')
            if h:
                bb=await h.bounding_box()
                if bb:
                    x0=bb['x']+bb['width']/2;y0=bb['y']+bb['height']/2
                    before=await pg.evaluate("()=>{const r=document.querySelector('.mbox').getBoundingClientRect();return [r.left,r.top]}")
                    await pg.mouse.move(x0,y0);await pg.mouse.down();await pg.mouse.move(x0-40,y0+30,steps=5);await pg.mouse.up()
                    after=await pg.evaluate("()=>{const r=document.querySelector('.mbox').getBoundingClientRect();return [r.left,r.top]}")
                    drag=(abs(after[0]-before[0])>5 or abs(after[1]-before[1])>5)
        if combates>=6 and drag is not None: break
        # pulsar: primero botones de ventana, si no, barra de acción
        done=await pg.evaluate('''()=>{const q=[...document.querySelectorAll('.mbox button.btn:not([disabled]),.mbox .mx')].filter(b=>b.offsetParent);
          const okb=q.find(b=>/OK|Aceptar|Pujar|Sacrificar|Descartar|Confirmar|Elegir|Seguir|Continuar|Terminar|No más|Pasar|Mover/i.test(b.textContent));
          if(!okb){const cs=[...document.querySelectorAll('.mbox .card,.mbox .pc,.mbox .pick')].filter(b=>b.offsetParent);if(cs.length){window.__ci=(window.__ci||0)+1;cs[window.__ci%cs.length].click();return 'card'}}
          const pref=q.find(b=>/OK|Aceptar|Elegir|Seguir|Continuar|Terminar|No más|Pasar|Pujar|Sacrificar|Mover/i.test(b.textContent))||q[0];
          if(pref){pref.click();return 'modal'}
          const a=[...document.querySelectorAll('#actbar .btn:not([disabled])')].filter(b=>b.offsetParent);const ab=a.find(b=>/Terminar|Fin|Pasar|Siguiente|Continuar/i.test(b.textContent))||a[0];
          if(ab){ab.click();return 'bar'} return ''}''')
        await pg.wait_for_timeout(120 if done else 350)
    await b.close(); return dict(vw=vw,vh=vh,pasos=pasos,ventanas=vistas,combates=combates,fuera=mal[:4],n_mal=len(mal),arrastre=drag,errores=errs[:4])
import re
def re_comb(t): return bool(re.search(r'atalla|sedio|espliegue|esaf',t))
async def main():
    bad=0
    async with async_playwright() as p:
        for vw,vh in ([tuple(map(int,sys.argv[1].split('x')))] if len(sys.argv)>1 else [(390,844),(844,390)]):
            r=await run(p,vw,vh); print(json.dumps(r,ensure_ascii=False),flush=True)
            if r['n_mal'] or r['errores'] or r['arrastre'] is not True or r['combates']<1: bad+=1
    print('Visual: %s'%('OK' if not bad else 'FALLOS (%d)'%bad)); print('NO MEDIDO: dispositivo real, gestos táctiles, rendimiento 3D (swiftshader en CPU); el juego no usa dados.'); sys.exit(bad)
asyncio.run(main())
