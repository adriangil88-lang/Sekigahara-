# Construye indice/indice_reglas.json: cada frase del reglamento con huella, sección, estado y anclas a pruebas.
import json,re,sys,os,hashlib
sys.path.insert(0,os.path.dirname(__file__))
import extraer_reglamento as X
PDF=sys.argv[1] if len(sys.argv)>1 else '/home/claude/sek/work/rules2016.pdf'
fr=X.frases()
for i,f in enumerate(fr): f['id']=i+1; f['h']=X.huella(f['txt'])
MAN=json.load(open(os.path.join(os.path.dirname(__file__),'clasificacion_manual.json')))   # {huella:{estado,motivo}}
def auto(fr):
    ex=False;st={}
    prev=None
    for f in fr:
        t=f['txt'];sec=f['sec']
        if sec!=prev: ex=False; prev=sec
        if re.match(r'^(EXAMPLE|Example)\b',t) and (t.isupper() or re.match(r'^EXAMPLE',t)): ex=True
        if re.match(r'^NOTE\b',t): ex=False
        if sec in ('0','1'): st[f['h']]=('no_normativa','introducción/componentes/índice'); continue
        if '. . . .' in t: st[f['h']]=('no_normativa','índice'); continue
        if re.match(r'^Example\b',t) and not ex: st[f['h']]=('no_normativa','ejemplo de una frase'); continue
        if ex: st[f['h']]=('no_normativa','ejemplo del reglamento'); continue
        if len(t)<30 and not t.endswith('.'): st[f['h']]=('no_normativa','pie de figura/rótulo'); continue
    return st
A=auto(fr)
for f in fr:
    h=f['h']
    if h in MAN: f['estado'],f['motivo']=MAN[h]['estado'],MAN[h]['motivo']
    elif h in A: f['estado'],f['motivo']=A[h]
    else: f['estado'],f['motivo']='normativa',''
out=[{'id':f['id'],'h':f['h'],'sec':f['sec'],'pag':f['pag'],'ini':' '.join(f['txt'].split()[:7]),'estado':f['estado'],'motivo':f['motivo']} for f in fr]
json.dump({'extractor':'v1','n':len(out),'frases':out},open(os.path.join(os.path.dirname(__file__),'indice_base.json'),'w'),ensure_ascii=False,indent=0)
import collections;print(len(out),collections.Counter(o['estado'] for o in out))
