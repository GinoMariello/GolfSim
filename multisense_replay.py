"""Decode entire recordings, saving predictions before scoring separately."""
import base64, cv2, json, pathlib, subprocess, time, sys, hashlib
root = pathlib.Path('MultiSenseGolf')
out = root/'predictions'
out.mkdir(exist_ok=True)
digest = hashlib.sha256(b''.join(pathlib.Path(p).read_bytes() for p in
    ['multisense_replay.py','multisense_video.js','sim.js','strikedet.js'])).hexdigest()
def run(path, worker):
    cap = cv2.VideoCapture(str(path))
    fps = cap.get(cv2.CAP_PROP_FPS)
    count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    frames = []
    while True:
        ok,frame = cap.read()
        if not ok: break
        scaled = cv2.resize(frame,(160,120),interpolation=cv2.INTER_AREA)
        rgba = cv2.cvtColor(scaled,cv2.COLOR_BGR2RGBA)
        frames.append(base64.b64encode(rgba).decode())
    cap.release()
    if not fps or len(frames)!=count or len(set(frames))<2:
        raise ValueError(f'{path} incomplete or frozen')
    worker.stdin.write(json.dumps(dict(fps=fps,frames=frames))+'\n')
    worker.stdin.flush()
    pred = json.loads(worker.stdout.readline())
    pred.update(fps=fps,frames=count,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),code=digest)
    return pred

with subprocess.Popen(['node','multisense_video.js'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as worker:
    seen = set()
    while True:
        for path in sorted(root.glob('P*_Swing*.mp4')):
            if path in seen or time.time()-path.stat().st_mtime<1: continue
            dest = out/(path.stem+'.json')
            if not dest.exists() or json.loads(dest.read_text())['code']!=digest or json.loads(dest.read_text())['sha256']!=hashlib.sha256(path.read_bytes()).hexdigest():
                pred = run(path,worker)
                dest.write_text(json.dumps(pred))
            seen.add(path)
            if len(seen)%25==0: print(len(seen),'processed',flush=True)
        if '--watch' not in sys.argv or len(seen)>=1557: break
        time.sleep(2)
    worker.stdin.close()
