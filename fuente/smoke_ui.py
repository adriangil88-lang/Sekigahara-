import asyncio,sys
from playwright.async_api import async_playwright
URL='file:///home/claude/sek/build/sekigahara_app.html'
VPS=[(390,844),(844,390),(1180,820)]
async def main():
    bad=0
    async with async_playwright() as p:
        for vw,vh in VPS:
            b=await p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
            pg=await (await b.new_context(viewport={'width':vw,'height':vh})).new_page(); errs=[]
            pg.on('pageerror',lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(800)
            await pg.click('#start'); await pg.wait_for_timeout(2500)
            ok=await pg.evaluate('!!(window.__S&&window.__S.g)')
            print('pantalla %dx%d: partida creada=%s errores=%d'%(vw,vh,ok,len(errs)))
            if errs or not ok: bad+=1; print(errs[:2])
            await b.close()
    print('Humo UI: %s'%('OK' if not bad else 'FALLOS'));sys.exit(bad)
asyncio.run(main())
