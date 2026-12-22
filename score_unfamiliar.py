"""Score browser rows after both readers finish. Arguments are driver logs, old set first."""
import csv,json,sys
with open('unfamiliar_results.csv','w',newline='') as out:
    writer=csv.writer(out,lineterminator='\n')
    writer.writerow(['set','image','framing','expected','previous','updated'])
    for group,path in zip(('previous','fresh'),sys.argv[1:],strict=True):
        rows=json.loads(next(line for line in open(path) if line.startswith('[[')))
        manifest=json.load(open('club_benchmark.json' if group=='previous' else 'unfamiliar.json'))
        for mode in ['center','guided']:
            subset=[r for r in rows if r[1]==mode]
            assert sorted(r[0] for r in subset)==[i for i,item in enumerate(manifest) if mode=='center' or item['guide']]
            for col in [3,4]:
                right=sum(r[col]==r[2] for r in subset)
                wrong=sum(r[col]!=None and r[col]!=r[2] for r in subset)
                print(group,mode,'previous' if col==3 else 'updated',right,wrong,len(subset)-right-wrong)
        for row in rows:writer.writerow([group]+row)
