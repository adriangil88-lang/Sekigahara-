import json,sys
q=sys.argv[1] if len(sys.argv)>1 else 'app'
t=open('template.html').read()
def rd(f): return open(f).read().replace('</script','<\\/script')
lv=json.load(open('levels.json'))
parts={'THREE':rd('three.min.js'),'DATA':'window.SEKI_DATA=(function(){var module={};var exports={};'+'' if False else rd('data.js'),'ENGINE':rd('engine.js'),'AI':rd('ai.js'),'ASSETS':rd('assets_%s.js'%q),'LEVELS':'window.SEKI_LEVELS='+json.dumps(lv)+';','UI':rd('ui.js'),'EXTRAS':rd('extras.js'),'NUBE':rd('nube.js'),'DOCS':rd('docs_%s.js'%q)}
parts['DATA']=rd('data.js')
for k,v in parts.items(): t=t.replace('/*%s*/'%k,v)
out='sekigahara_%s.html'%q; open(out,'w').write(t); import os; print(out,os.path.getsize(out)//1024,'KB')
