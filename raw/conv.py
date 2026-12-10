import re,sys,json,glob
OCT={'_':2,'.':3,'':4,'^':5,'*':6}
CAT={'jul':'jul','pop':'pop','klassiskt':'klassiskt'}
SRC={'noobnotes':'Toner från noobnotes.net. Rytmen är förenklad.','pianokeyboardnotes':'Toner från pianokeyboardnotes.com. Rytmen är förenklad.','minne':'Känd melodi, inte kontrollerad mot källa.'}
tokre=re.compile(r'([._^*]?)([A-G])(#|b)?')
out=[]
for f in sorted(glob.glob('/mnt/project-files/pianolararen/raw/*.txt')):
    cat=re.sub(r'\d','',f.split('/')[-1][:-4])
    for block in open(f).read().split('### ')[1:]:
        head,*lines=block.strip('\n').split('\n')
        sid,title,frm,keys,src=[x.strip() for x in head.split('|')]
        phrases=[]
        for ln in lines:
            ln=ln.replace('~','').strip()
            if not ln: continue
            notes=[]
            for t in ln.split():
                grp=[x for x in tokre.findall(t)]
                d='0.5' if len(grp)>1 else '1'
                for p,L,acc in grp:
                    notes.append([f"{L}{acc or ''}{OCT[p]}",d])
            if notes:
                notes[-1][1]='2'
                phrases.append(' '.join(n if d=='1' else f"{n}:{d}" for n,d in notes))
        if not phrases: print('EMPTY',sid,file=sys.stderr);continue
        o={'id':sid,'title':title,'from':frm,'cat':cat,'keys':[k.strip() for k in keys.split(',')],'tempo':100,'notes':' | '.join(phrases),'src':SRC[src]}
        out.append(o)
ids=[o['id'] for o in out];assert len(ids)==len(set(ids)),[i for i in ids if ids.count(i)>1]
print(',\n'.join(' '+json.dumps(o,ensure_ascii=False) for o in out))
print(len(out),'songs',file=sys.stderr)
