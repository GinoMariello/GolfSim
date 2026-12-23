// Consume capture timestamps directly where possible. Preview callbacks can be
// capped by the screen refresh rate even when the camera is running faster.
function watchCamera(video, consume, interrupted) {
  const source = video.srcObject?.getVideoTracks?.()[0];
  let stopped = false, reader, worker, clone, callback, timeout, mode;
  let previous = -Infinity, still = 0;
  const release = () => {
    clearTimeout(timeout);
    reader?.cancel().catch(()=>{});
    worker?.terminate();
    clone?.stop();
    reader = worker = clone = null;
  };
  function stop(){
    stopped=true;
    release();
    if(video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(callback);
    else cancelAnimationFrame(callback);
  }
  function fallback(){
    if(stopped || mode==='preview') return;
    mode='preview';
    release();
    previous=-Infinity;
    function tick(now,meta){
      if(stopped) return;
      callback=video.requestVideoFrameCallback ? video.requestVideoFrameCallback(tick) : requestAnimationFrame(tick);   // first, so one bad frame cannot end the feed
      let ms=(meta?.mediaTime ?? video.currentTime)*1000;
      // Some phones give live video a media clock that stands still or restarts. Use the display clock then.
      if(still>=30 && source) ms=now;
      else if(ms<=previous){if(++still===30)previous=-Infinity;}
      else still=0;
      if(ms>previous && video.videoWidth){
        previous=ms;
        consume(video,ms,mode);
      }
    }
    tick();
  }
  function receive(frame){
    try {
      if(stopped || mode==='preview') return;
      const ms=frame.timestamp/1000;
      if(!Number.isFinite(ms) || frame.displayWidth!==video.videoWidth || frame.displayHeight!==video.videoHeight){
        fallback();return;
      }
      if(ms>previous){
        previous=ms;
        consume(frame,ms,mode);
      }
      clearTimeout(timeout);
      timeout=setTimeout(fallback,2000);
    } finally {frame.close();}
  }
  async function pump(){
    try {
      const input=reader;
      while(!stopped && mode==='capture'){
        const {value,done}=await input.read();
        if(done) break;
        receive(value);
      }
    } catch(e){console.warn('Direct camera frames unavailable',e);}
    fallback();
  }
  if(source) source.addEventListener('ended',()=>{if(!stopped){stop();interrupted();}},{once:true});
  try {
    if(!source) fallback();
    else {
      mode='capture';
      timeout=setTimeout(fallback,2500);
      clone=source.clone();
      if(typeof MediaStreamTrackProcessor==='function'){
        reader=new MediaStreamTrackProcessor({track:clone,maxBufferSize:1}).readable.getReader();
        pump();
      } else {
        worker=new Worker('camera-worker.js');
        worker.onerror=fallback;
        worker.onmessage=({data})=>{
          if(!data) return fallback();
          try {receive(data);} catch {fallback();}
          worker?.postMessage('next');
        };
        worker.postMessage(clone,[clone]);
      }
    }
  } catch {fallback();}
  return stop;
}
