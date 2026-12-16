import os,sys,json,time,shutil,subprocess
from PIL import Image,ImageDraw,ImageFont
out=sys.argv[1] if len(sys.argv)>1 else '../out/pwa'
subprocess.check_call(['python3','pack_html.py','app'])
os.makedirs(out,exist_ok=True)
VER='sekigahara-v6-'+time.strftime('%Y%m%d%H%M%S')
h=open('sekigahara_app.html').read()
h=h.replace('<head>','<head><link rel="manifest" href="manifest.json"><meta name="theme-color" content="#241a14"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><link rel="apple-touch-icon" href="icon-192.png">',1)
open(out+'/index.html','w').write(h)
json.dump({"name":"Sekigahara · La unificación de Japón","short_name":"Sekigahara","lang":"es","start_url":"./index.html","scope":"./","display":"fullscreen","orientation":"any","background_color":"#1b1713","theme_color":"#1b1713","icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"}]},open(out+'/manifest.json','w'),ensure_ascii=False,indent=1)
sw="""const VER='%s';
const FILES=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VER).then(c=>c.addAll(FILES)));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VER).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('message',e=>{if(e.data==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);const page=e.request.mode==='navigate'||u.pathname.endsWith('/index.html')||u.pathname.endsWith('/');if(page&&u.origin===location.origin){e.respondWith(new Promise(res=>{let done=false;const t=setTimeout(()=>{if(done)return;caches.match('./index.html').then(c=>{if(c&&!done){done=true;res(c);}});},4000);fetch(e.request,{cache:'no-cache'}).then(n=>{clearTimeout(t);if(n&&n.ok){const c=n.clone();caches.open(VER).then(ch=>ch.put('./index.html',c));}if(!done){done=true;res(n);}}).catch(()=>{clearTimeout(t);caches.match('./index.html').then(c=>{if(!done){done=true;res(c||Response.error());}});});}));return;}e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(n=>{if(n&&n.ok&&u.origin===location.origin){const c=n.clone();caches.open(VER).then(ch=>ch.put(e.request,c));}return n;}).catch(()=>caches.match('./index.html'))));});
"""%VER
open(out+'/sw.js','w').write(sw)
for sz in (192,512):
    im=Image.new('RGB',(sz,sz),(27,23,19));d=ImageDraw.Draw(im);m=sz//10
    d.ellipse([m,m,sz-m,sz-m],fill=(227,196,71),outline=(138,109,31),width=max(2,sz//40))
    d.rounded_rectangle([sz*0.34,sz*0.22,sz*0.66,sz*0.78],radius=sz//14,fill=(27,23,19))
    for i in range(3): d.ellipse([sz*0.45,sz*(0.30+i*0.14),sz*0.55,sz*(0.30+i*0.14)+sz*0.10],fill=(227,196,71))
    im.save(out+'/icon-%d.png'%sz)
print('pwa',out,VER)
