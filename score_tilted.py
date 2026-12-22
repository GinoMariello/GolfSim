"""Validate identical framing coverage and report correct / wrong / no-read."""
import json,sys,csv
with open('tilted_results.csv','w',newline='') as out:
    w=csv.writer(out,lineterminator='\n')
    w.writerow(['set','id','view','expected','previous','updated'])
    for name,path in zip(['fresh30','fresh15','prior30'],sys.argv[1:],strict=True):
        rows=json.loads(next(l for l in open(path) if l.startswith('[[')))
        photos=json.load(open('unfamiliar.json' if name=='prior30' else 'tilted.json'))
        for mode in ['center','left','right']:
            assert [r[0] for r in rows if r[1]==mode]==[i for i,p in enumerate(photos) if mode=='center' or p['guide']]
        for center in [True,False]:
            group=[r for r in rows if (r[1]=='center')==center]
            for k in [3,4]:
                good=sum(r[2]==r[k] for r in group)
                wrong=sum(r[k]!=None and r[k]!=r[2] for r in group)
                print(name,'center' if center else 'shift',k,good,wrong,len(group)-good-wrong)
        for row in rows:w.writerow([name]+row)
