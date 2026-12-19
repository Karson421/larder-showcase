import type {GestureType} from './types';

// Three consistent frames to engage. Brief landmark loss should not repeat a step.
export function poseGate(){
  let previous: GestureType|null=null, frames=0, held: GestureType|null=null;
  return (pose:GestureType|null):GestureType|null=>{
    frames=pose===previous?frames+1:1;
    previous=pose;
    if(frames<3)return null;
    if(!pose){held=null;return null}
    if(pose===held)return null;
    held=pose;
    return pose;
  };
}
