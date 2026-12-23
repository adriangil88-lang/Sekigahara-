# Extrae las frases del reglamento 2016 (PDF) por columnas, con sección, página y huella sha1.
import re,sys,hashlib,json,warnings
warnings.filterwarnings('ignore')
import fitz
PDF=sys.argv[1] if len(sys.argv)>1 else '/home/claude/sek/work/rules2016.pdf'
def norm(s): return re.sub(r'\s+',' ',s.replace('\u00ad','').replace('’',"'").replace('“','"').replace('”','"')).strip()
def huella(s): return hashlib.sha1(norm(s).lower().encode()).hexdigest()[:12]
HEAD=re.compile(r'^(\d{1,2}(?:\.\d{1,2}){0,3})\.?\s+([A-ZŌ][A-Za-zŌōáéíóú0-9 ,&/\'\-–—():]+)$')
def lineas():
    d=fitz.open(PDF)
    for pi in range(1,len(d)):
        pg=d[pi]; W=pg.rect.width; blocks=[b for b in pg.get_text('blocks') if b[6]==0]
        def col(b): return 0 if (b[0]+b[2])/2<W/2 else 1
        # bloques que cruzan ambas columnas (título de página) se tratan como columna 0 al principio
        blocks.sort(key=lambda b:(col(b) if (b[2]-b[0])<W*0.7 else -1,b[1],b[0]))
        for b in blocks:
            for l in b[4].split('\n'):
                l=norm(l)
                if not l or l.startswith('SEKIGAHARA —') or re.fullmatch(r'\d{1,2}',l) or 'GMT Games' in l and len(l)<60: continue
                yield pi+1,l
def frases():
    sec='0';sect='(portada)';buf='';pg0=2;out=[]
    def flush(p):
        nonlocal buf
        t=norm(buf);buf=''
        if not t: return
        for s in re.split(r'(?<=[.!?])\s+(?=[A-Z"(¿¡0-9ŌŌ])|\s*•\s*',t):
            s=norm(s)
            if len(s)>=12: out.append({'sec':sec,'sect':sect,'pag':p,'txt':s})
    last=2
    for p,l in lineas():
        if p>=12 and l.startswith('CREDITS'): break
        m=HEAD.match(l)
        if m and len(l)<70 and not l.endswith('.') and (m.group(1).count('.')>0 or l.isupper() or len(l.split())<=4):
            flush(last); sec=m.group(1);sect=m.group(2);last=p;continue
        if re.fullmatch(r'[A-ZŌ][A-ZŌ \-]{3,40}',l) and not buf: flush(last); sect=l; last=p; continue
        if not buf: last=p
        buf+=(' ' if buf and not buf.endswith('-') else '')+l
    flush(last)
    return out
if __name__=='__main__':
    fr=frases()
    for i,f in enumerate(fr): f['id']=i+1; f['h']=huella(f['txt'])
    json.dump(fr,open(sys.argv[2] if len(sys.argv)>2 else 'frases_tmp.json','w'),ensure_ascii=False)
    print(len(fr),'frases');
    import collections;c=collections.Counter(f['sec'] for f in fr);print(sorted(c.items(),key=lambda x:[int(y) for y in x[0].split('.')])[:100])
