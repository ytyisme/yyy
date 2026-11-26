import {MOON_SPAWN, PHASE, VOYAGE_LAYOUT, clampLookPitch} from "./escape-earth.mjs";

export function escapeFocusTargets(phase){
  if(phase===PHASE.voyage){
    return [
      {x:-1.0,y:1.3,z:-4},{x:1.0,y:1.7,z:-4},
      {x:0,y:1.5,z:-6},{x:0,y:1.45,z:-2}
    ];
  }
  if(phase===PHASE.moon){
    return [
      {x:-1.4,y:1.35,z:MOON_SPAWN.z+4},{x:1.4,y:1.7,z:MOON_SPAWN.z+6},
      {x:0,y:1.55,z:MOON_SPAWN.z},{x:0,y:1.5,z:MOON_SPAWN.z+8}
    ];
  }
  return [
    {x:0,y:1.6,z:6},{x:0,y:2.0,z:11},
    {x:-1.2,y:1.5,z:9},{x:1.2,y:1.8,z:10}
  ];
}

export function fitCameraForEscape(camera,w,h,phase=PHASE.city){
  const width=Math.max(1,w||390), height=Math.max(1,h||844);
  camera.aspect=width/height;
  camera.fov=width>height?52:62;
  camera.near=0.08;
  camera.far=phase===PHASE.voyage||phase===PHASE.moon?620:400;
  if(typeof camera.updateProjectionMatrix==="function")camera.updateProjectionMatrix();
  return camera;
}

export function walkCameraRig(pose,look,range=32){
  const yaw=Number.isFinite(Number(look?.yaw))?Number(look.yaw):0;
  const pitch=clampLookPitch(look?.pitch??0);
  const dist=4.4, ey=1.55, px=pose?.x||0, pz=pose?.z||0;
  const cx=px-Math.sin(yaw)*dist;
  const cy=Math.max(0.8,ey+1.1);
  const cz=pz-Math.cos(yaw)*dist;
  const span=Number.isFinite(Number(range))?Math.max(1,Number(range)):32;
  const cp=Math.cos(pitch), sp=Math.sin(pitch);
  return {x:cx,y:cy,z:cz,targetX:cx+Math.sin(yaw)*cp*span,targetY:cy+sp*span,targetZ:cz+Math.cos(yaw)*cp*span,yaw,pitch};
}

export function walkLookPoint(pose,look,range=32){
  const rig=walkCameraRig(pose,look,range);
  return {x:rig.targetX,y:rig.targetY,z:rig.targetZ,yaw:rig.yaw,pitch:rig.pitch};
}

export function applyWalkCamera(camera,pose,look,phase){
  if(phase===PHASE.voyage){
    const cam=VOYAGE_LAYOUT.cam, look=VOYAGE_LAYOUT.look;
    camera.position.set(cam.x,cam.y,cam.z);
    if(typeof camera.lookAt==="function")camera.lookAt(look.x,look.y,look.z);
    if(typeof camera.updateMatrixWorld==="function")camera.updateMatrixWorld(true);
    return camera;
  }
  const rig=walkCameraRig(pose,look,32);
  camera.position.set(rig.x,rig.y,rig.z);
  if(typeof camera.lookAt==="function")camera.lookAt(rig.targetX,rig.targetY,rig.targetZ);
  if(typeof camera.updateMatrixWorld==="function")camera.updateMatrixWorld(true);
  return camera;
}

export function projectPoint(camera,point,width,height){
  const w=Math.max(width,1),h=Math.max(height,1);
  if(typeof camera.updateMatrixWorld==="function")camera.updateMatrixWorld(true);
  const e=camera.matrixWorldInverse&&camera.matrixWorldInverse.elements;
  const p=camera.projectionMatrix&&camera.projectionMatrix.elements;
  if(!e||!p)return null;
  const x=point.x,y=point.y,z=point.z;
  const ex=e[0]*x+e[4]*y+e[8]*z+e[12];
  const ey=e[1]*x+e[5]*y+e[9]*z+e[13];
  const ez=e[2]*x+e[6]*y+e[10]*z+e[14];
  const ew=e[3]*x+e[7]*y+e[11]*z+e[15];
  const cx=p[0]*ex+p[4]*ey+p[8]*ez+p[12]*ew;
  const cy=p[1]*ex+p[5]*ey+p[9]*ez+p[13]*ew;
  const cz=p[2]*ex+p[6]*ey+p[10]*ez+p[14]*ew;
  const cw=p[3]*ex+p[7]*ey+p[11]*ez+p[15]*ew;
  if(!cw)return null;
  const ndcX=cx/cw, ndcY=cy/cw, ndcZ=cz/cw;
  return {ndcX,ndcY,ndcZ,x:(ndcX*0.5+0.5)*w,y:(1-(ndcY*0.5+0.5))*h,visible:ndcZ>=-1&&ndcZ<=1};
}

export function allTargetsVisible(camera,w,h,phase=PHASE.city,margin=0.02){
  fitCameraForEscape(camera,w,h,phase);
  const pose=phase===PHASE.moon?{x:MOON_SPAWN.x,y:MOON_SPAWN.y,z:MOON_SPAWN.z}:{x:0,y:0,z:6};
  applyWalkCamera(camera,pose,{yaw:0,pitch:-0.08},phase);
  const pts=escapeFocusTargets(phase);
  const hits=pts.map(pt=>projectPoint(camera,pt,w,h));
  const ok=hits.every(hit=>hit&&hit.visible&&hit.ndcX>=-1+margin&&hit.ndcX<=1-margin&&hit.ndcY>=-1+margin&&hit.ndcY<=1-margin);
  return {ok,hits,count:pts.length};
}
