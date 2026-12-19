import React,{useEffect,useRef,useState} from 'react';
import type {Hands,Results} from '@mediapipe/hands';
import {recognizeGesture} from './gestureClassifier';
import {DEFAULT_CONFIG} from './constants';
import {poseGate} from './poseGate';

type HandConstructor = typeof Hands;
let loading:Promise<HandConstructor>|undefined;
function load(){
  if(!loading)loading=new Promise<HandConstructor>((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='/hands/hands.js';
    script.onload=()=>{const api=(window as Window & {Hands?:HandConstructor}).Hands; if(api)resolve(api);else reject()};
    script.onerror=()=>reject();
    document.head.appendChild(script);
  }).catch(e=>{loading=undefined;throw e});
  return loading;
}
export function HandControl({onStep}:{onStep:(delta:number)=>void}){
  const [enabled,setEnabled]=useState(false);
  const [message,report]=useState('');
  const latest=useRef(onStep);
  latest.current=onStep;
  useEffect(()=>{
    if(!enabled)return;
    let stopped=false,stream:MediaStream|undefined,model:Hands|undefined,frame=0;
    const video=document.createElement('video');
    video.muted=true;video.playsInline=true;
    const gate=poseGate();
    function stop(){
      stopped=true;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach(t=>t.stop());
      video.srcObject=null;
      void model?.close().catch(()=>{});
    }
    function hide(){if(document.hidden){setEnabled(false);report('Camera off. Enable again to resume.')}}
    function fail(){
      if(stopped)return;
      setEnabled(false);
      report('Camera unavailable. Check camera permission and HTTPS, or use the step buttons.');
    }
    async function start(){
      report('Allow camera access to use gestures on this device.');
      const camera=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:640,height:480}});
      if(stopped){camera.getTracks().forEach(t=>t.stop());return}
      stream=camera;
      camera.getVideoTracks()[0].onended=fail;
      video.srcObject=camera;
      await video.play();
      if(stopped)return;
      report('Loading hand recognition…');
      const Detector=await load();
      if(stopped)return;
      const detector=new Detector({locateFile:file=>'/hands/'+file});
      model=detector;
      detector.setOptions({maxNumHands:1,modelComplexity:0,minDetectionConfidence:0.65,minTrackingConfidence:0.6});
      detector.onResults((r:Results)=>{
        if(stopped)return;
        report('Camera on · One finger forward, two back. Lower your hand to repeat.');
        const landmarks=r.multiHandLandmarks?.[0];
        const pose=landmarks?.length===21?recognizeGesture({landmarks},[],DEFAULT_CONFIG):null;
        const action=gate(pose);
        if(action==='index_only'||action==='index_middle')latest.current(action==='index_only'?1:-1);
      });
      let last=0;
      async function tick(now:number){
        if(stopped)return;
        if(now-last>80){last=now;await detector.send({image:video})}
        if(!stopped)frame=requestAnimationFrame(t=>void tick(t).catch(fail));
      }
      await tick(performance.now());
    }
    document.addEventListener('visibilitychange',hide);
    void start().catch(fail);
    return ()=>{stop();document.removeEventListener('visibilitychange',hide)};
  },[enabled]);
  return <div style={{display:'flex',alignItems:'center',flexWrap:'wrap',gap:10,font:'14px system-ui',color:'#36574b'}}>
    <button type="button" aria-pressed={enabled} onClick={()=>{report('');setEnabled(!enabled)}} style={{background:enabled?'#173e31':'transparent',color:enabled?'white':'inherit',border:'1px solid #bdcfc5',borderRadius:24,padding:'10px 15px',cursor:'pointer'}}>{enabled?'Turn camera off':'Hand gestures'}</button>
    <span role="status" style={{flex:'1 1 180px'}}>{message}</span>
  </div>;
}
