// Keep at most one transferred frame in flight. The read queue drops old
// frames under load instead of letting the displayed shot lag the swing.
let reader;
onmessage=async ({data})=>{
  try {
    if(data!=='next') reader=new MediaStreamTrackProcessor({track:data,maxBufferSize:1}).readable.getReader();
    const {value,done}=await reader.read();
    if(done) postMessage(null);
    else postMessage(value,[value]);
  } catch {postMessage(null);}
};
