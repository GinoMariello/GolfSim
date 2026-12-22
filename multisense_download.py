"""Fetch only front camera recordings from the public Dataverse ZIPs."""
import concurrent.futures as futures
import json, pathlib, struct, subprocess, zlib, zipfile, io, itertools, re, os, sys

root = pathlib.Path('MultiSenseGolf')
root.mkdir(exist_ok=True)
api = 'https://dataverse.harvard.edu/api/'
def get(url, span=None):
    args = ['curl','-fsSL','--retry','3','--max-time','120']
    if span:
        args.extend(['--range','%d-%d'%span])
    data = subprocess.check_output(args+[url])
    if span and len(data) != span[1]-span[0]+1:
        raise ValueError('Invalid range response')
    return data

def index(f):
    url = api+'access/datafile/'+str(f['id'])
    size = f['filesize']
    # Use the signed object URL for all ranges in this archive.
    direct = subprocess.check_output(['curl','-fsS','--retry','3','-o','/dev/null','-w','%{redirect_url}',url],text=True) or url
    tail = get(direct,(size-65536,size-1))
    end = tail.rindex(b'PK\x05\x06')
    length, offset = struct.unpack_from('<II',tail,end+12)
    directory = get(direct,(offset,size-1))
    result = []
    with zipfile.ZipFile(io.BytesIO(directory)) as archive:
        for entry in archive.infolist():
            match = re.search(r'(Swing\d+)/Front_View/RGB_Video.mp4$',entry.filename)
            if match:
                name = f['filename'][:3]+'_'+match[1]+'.mp4'
                result.append((direct,offset+entry.header_offset,entry,name))
    print(f['filename'],len(result),flush=True)
    return result

def download(job):
    url,start,entry,name = job
    path = root/name
    if path.exists() and zlib.crc32(path.read_bytes()) == entry.CRC:
        return
    raw = get(url,(start,start+entry.compress_size+1023))
    assert raw.startswith(b'PK\x03\x04')
    pos = 30+sum(struct.unpack_from('<HH',raw,26))
    data = raw[pos:pos+entry.compress_size]
    if entry.compress_type == zipfile.ZIP_DEFLATED:
        data = zlib.decompress(data,-15)
    if len(data)!=entry.file_size or zlib.crc32(data)!=entry.CRC:
        raise ValueError(name)
    tmp = path.with_suffix('.%d.part'%os.getpid())
    tmp.write_bytes(data)
    tmp.replace(path)

if __name__ == '__main__':
    meta = root/'metadata.json'
    if not meta.exists():
        meta.write_bytes(get(api+'datasets/:persistentId/?persistentId=doi:10.7910/DVN/LCCLLW'))
    files = [f['dataFile'] for f in json.loads(meta.read_text())['data']['latestVersion']['files']]
    docs = root/'Documentation.zip'
    if not docs.exists():
        docs.write_bytes(get(api+'access/datafile/'+str(next(f['id'] for f in files if f['filename']==docs.name))))
    with futures.ThreadPoolExecutor(10) as pool:
        groups = list(pool.map(index,[f for f in files if f['filename'].startswith('P')]))
        jobs = [j for batch in itertools.zip_longest(*groups) for j in batch if j]
        print(len(jobs),'recordings',sum(j[2].file_size for j in jobs),'bytes',flush=True)
        if "--reverse" in sys.argv: jobs.reverse()
        for i,res in enumerate(pool.map(download,jobs)):
            if i%50==0: print(i+1,'verified',flush=True)
