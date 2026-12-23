# Une indice_base.json con registro.json: ancla cada frase normativa a las aserciones (archivo#etiqueta) de su sección.
import json,re,collections,os
D=os.path.dirname(__file__) or '.'
base=json.load(open(D+'/indice_base.json'));reg=json.load(open(D+'/registro.json'))
fr=base['frases'];secs={f['sec'] for f in fr if f['estado']=='normativa'}
allsecs=set()
for s in secs:
    p=s.split('.')
    for i in range(1,len(p)+1): allsecs.add('.'.join(p[:i]))
def etq_secs(k,v):
    lab=k.split('#',1)[1];out=set()
    m=re.match(r'^[A-Za-z]{1,3}(\d{1,2}(?:\.\d{1,2}){0,3})',lab)
    if m: out.add(m.group(1))
    for t in re.findall(r'(?<![\d.])(\d{1,2}(?:\.\d{1,2}){1,3})(?![\d])',lab+' '+(v.get('d') or '')): out.add(t)
    return {s for s in out if s in allsecs}
L={k:etq_secs(k,v) for k,v in reg['etiquetas'].items() if v['p']>0 and v['f']==0}
def cubre(ls,fs):  # exacta: misma sección o la etiqueta es de una subsección de la frase; heredada: la etiqueta es de una sección padre
    if ls==fs or ls.startswith(fs+'.'): return 'exacta'
    if fs.startswith(ls+'.'): return 'heredada'
    return None
MAN=json.load(open(D+'/anclas_manuales.json')) if os.path.exists(D+'/anclas_manuales.json') else {}
def nz(t): return re.sub(r'[^a-z0-9]','',t.lower())
DIR={}
for k,v in reg['etiquetas'].items():
    if v['p']>0 and v['f']==0:
        m=re.match(r'^[^#]+#F(\d+(?:\.\d+){0,3})\|(.*)$',k)
        if m: DIR[k]=(m.group(1),nz(m.group(2))[:18])
use=collections.Counter()
for f in fr:
    f['anclas']=[]
    if f['estado']!='normativa': continue
    for k,ss in L.items():
        for s in ss:
            c=cubre(s,f['sec'])
            if c=='exacta': f['anclas'].append(k); break
    f['directas']=sorted(k for k,(sc,tx) in DIR.items() if cubre(sc,f['sec'])=='exacta' and len(tx)>=10 and nz(f['ini']).startswith(tx[:12]))
    f['manuales']=[k for k in MAN.get(f['h'],[]) if k in reg['etiquetas'] and reg['etiquetas'][k]['f']==0 and reg['etiquetas'][k]['p']>0]
    f['tipo']='exacta'
    if not f['anclas']:
        for k,ss in L.items():
            if any(cubre(s,f['sec'])=='heredada' for s in ss): f['anclas'].append(k)
        if f['anclas']: f['tipo']='heredada'
    f['anclas']=sorted(set(f['anclas']+f['directas']+f['manuales']))
    if f['directas'] or f['manuales']: f['tipo']='directa'
    for a in f['anclas']: use[a]+=1
for f in fr:
    if f['estado']=='normativa': f['estado']='cubierta' if f['anclas'] else 'hueco'
json.dump({'extractor':base['extractor'],'n':len(fr),'frases':fr},open(D+'/indice_reglas.json','w'),ensure_ascii=False,indent=0)
c=collections.Counter(f['estado'] for f in fr);print(dict(c))
print('huecos por sección:',collections.Counter(f['sec'] for f in fr if f['estado']=='hueco'))
