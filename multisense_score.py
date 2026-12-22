"""Join already-saved video predictions with launch monitor data. No fitting."""
import csv, io, json, math, pathlib, statistics, subprocess, zipfile
root = pathlib.Path('MultiSenseGolf')
with zipfile.ZipFile(root/'Documentation.zip') as z:
    table = list(csv.DictReader(io.TextIOWrapper(z.open('Annotation Data.csv'),encoding='utf-8-sig')))
def number(value):
    v = value.strip().upper()
    if v in ('-','','L','R'): return None
    if v.startswith(('L','R')): return (-1 if v[0]=='L' else 1)*float(v[1:])
    return float(v)
fields = {'carry':'Carry Distance (m)','total':'Total Distance (m)','ballSpeed':'Ball Speed (m/s)',
          'clubSpeed':'Club Speed (m/s)','launch':'Launch Angle (deg)','startDir':'Horizontal Launch Angle (deg)',
          'face':'Clubface Angle (deg)','spin':'Backspin (rpm)','offline':'Lateral Distance (m)'}
units = dict(carry='yd',total='yd',ballSpeed='mph',clubSpeed='mph',launch='deg',startDir='deg',face='deg',spin='rpm',offline='yd')
rows,launches = [],{}
for record in table:
    key = 'P%02d_Swing%02d'%(int(record['Participant Number']),int(record['Swing Number']))
    path = root/'predictions'/(key+'.json')
    if not path.exists(): continue
    pred = json.loads(path.read_text())
    shots = pred['shots']
    row = dict(clip=key,frames=pred['frames'],motion=int(any(e[1]=='swing' for e in pred['events'])),shots=len(shots))
    for k,name in fields.items():
        measured = number(record[name])
        if measured is not None:
            measured /= {'mph':0.44704,'yd':0.9144}.get(units[k],1)
        row['monitor_'+k] = measured
        row['video_'+k] = shots[0][k] if len(shots)==1 else None
    flags = []
    if row['monitor_launch'] is not None and not -90 <= row['monitor_launch'] <= 90:
        flags.append('invalid_launch_angle')
    if row['monitor_total'] is not None and row['monitor_total'] > 1000:
        flags.append('total_over_1000yd')
    if record['Lateral Distance (m)'].strip().upper() in ('L','R'):
        flags.append('missing_lateral_magnitude')
    row['flags'] = '|'.join(flags)
    rows.append(row)
    # Separate physics check: launch inputs only, never distance or landing location.
    side = number(record['Sidespin (rpm)'])
    inputs = {k:row['monitor_'+k] for k in ['ballSpeed','launch','startDir','spin']}
    if side is not None and None not in inputs.values() and 'invalid_launch_angle' not in flags:
        inputs['tilt'] = math.degrees(math.atan2(side,inputs['spin']))
        inputs['spin'] = math.hypot(side,inputs['spin'])
        launches[key] = inputs
# Send no identifiers or distance labels to the flight model.
code = """const Sim = require('./sim');
const inputs = JSON.parse(require('fs').readFileSync(0,'utf8'));
console.log(JSON.stringify(inputs.map(L=>{
  const {carry,total,offline}=Sim.fly(L,undefined,{rho:1.225*288.15/((70-32)*5/9+273.15)});
  return {carry,total,offline};
})));"""
flights = dict(zip(launches,json.loads(subprocess.check_output(['node','-e',code],input=json.dumps(list(launches.values())).encode()))))
for row in rows:
    for k in ['carry','total','offline']:
        row['flight_'+k] = flights.get(row['clip'],{}).get(k)
    for source in ['video','flight']:
        for k in fields:
            if source+'_'+k not in row: continue
            a,b = row[source+'_'+k],row['monitor_'+k]
            row[source+'_error_'+k] = a-b if None not in (a,b) else None
assert len(set(r['clip'] for r in rows))==len(rows)
with open('multisense_results.csv','w',newline='') as f:
    writer = csv.DictWriter(f,fieldnames=rows[0])
    writer.writeheader()
    writer.writerows(rows)
print(f"{len(rows)}/{len(table)} clips, {sum(r['frames'] for r in rows)} frames, {sum(r['motion'] for r in rows)} with motion, {sum(r['shots']==1 for r in rows)} single shots, {sum(r['shots']>1 for r in rows)} multiple")
print('Monitor carry available:',sum(r['monitor_carry'] is not None for r in rows))
print('source metric unit n predicted_mean reference_mean bias MAE median_abs RMSE')
for source in ['video','flight']:
    for k in fields:
        pairs = [(r[source+'_'+k],r['monitor_'+k]) for r in rows if r.get(source+'_error_'+k) is not None]
        if not pairs: continue
        if k=='total':
            errors = [abs(x-y) for x,y in pairs]
            print(source,'total including flagged totals',len(pairs),'MAE',round(statistics.mean(errors),2))
            pairs = [(x,y) for x,y in pairs if y<=1000]
            if not pairs: continue
        a,b = zip(*pairs)
        d = [x-y for x,y in pairs]
        metrics = [statistics.mean(a),statistics.mean(b),statistics.mean(d),statistics.mean(map(abs,d)),statistics.median(map(abs,d)),math.sqrt(statistics.mean(x*x for x in d))]
        print(source,k,units[k],len(d),*(round(x,2) for x in metrics))
pathlib.Path('multisense_data.js').write_text('const records = '+json.dumps(rows,allow_nan=False,separators=(',',':'))+';\n')
