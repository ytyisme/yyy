import * as THREE from './three.module.js';
import {LAYOUT, WIRES, PORTS, PORT_ORDER, nukeExtentPoints} from './wire-puzzle.mjs';

export function wirePuzzleTargets(){
  const points={
    ...nukeExtentPoints(LAYOUT)
  };
  for(const wire of WIRES){
    const spot=LAYOUT.wires[wire.id];
    points[wire.id+'-start']=[spot.start.x,spot.start.y,spot.start.z];
    points[wire.id+'-tip']=[spot.tip.x,spot.tip.y,spot.tip.z];
    points[wire.id+'-label']=[spot.tip.x,spot.tip.y+0.22,spot.tip.z];
  }
  for(const id of PORT_ORDER){
    const spot=LAYOUT.ports[id];
    points[id]=[spot.x,spot.y,spot.z];
    points[id+'-label']=[spot.x,spot.y+0.22,spot.z];
  }
  return points;
}

export function fitCameraForWirePuzzle(aspect){
  const wide=Math.max(0.45,Number(aspect)||1);
  const halfWidth=2.15;
  const fov=wide<1?54:42;
  const vFovRad=fov*Math.PI/180;
  const hFov=2*Math.atan(Math.tan(vFovRad/2)*wide);
  const dist=halfWidth/Math.tan(hFov/2);
  const z=Math.max(wide<1?5.6:4.8,dist*0.95);
  const y=wide<1?Math.max(2.4,z*0.42):Math.max(1.8,z*0.34);
  return {
    aspect:wide,
    fov,
    near:0.1,
    far:50,
    position:{x:-0.08,y,z},
    look:{x:0,y:0.28,z:0.08}
  };
}

export function applyWireCamera(camera,aspect){
  const fitted=fitCameraForWirePuzzle(aspect);
  camera.fov=fitted.fov;
  camera.near=fitted.near;
  camera.far=fitted.far;
  camera.aspect=fitted.aspect;
  camera.position.set(fitted.position.x,fitted.position.y,fitted.position.z);
  camera.lookAt(fitted.look.x,fitted.look.y,fitted.look.z);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return fitted;
}

export function projectWorld(camera,x,y,z){
  const v=new THREE.Vector3(x,y,z).project(camera);
  return {x:v.x,y:v.y,z:v.z};
}

export function isInView(camera,x,y,z,pad=0.92){
  const p=projectWorld(camera,x,y,z);
  return Math.abs(p.x)<=pad&&Math.abs(p.y)<=pad&&p.z>=-1&&p.z<=1;
}

export function pointerOnPlane(camera,clientX,clientY,rect,planeZ){
  const ndc=new THREE.Vector2(
    ((clientX-rect.left)/Math.max(1,rect.width))*2-1,
    -((clientY-rect.top)/Math.max(1,rect.height))*2+1
  );
  const ray=new THREE.Raycaster();
  ray.setFromCamera(ndc,camera);
  const z=planeZ==null?0.12:planeZ;
  const plane=new THREE.Plane(new THREE.Vector3(0,0,1),-z);
  const hit=new THREE.Vector3();
  if(!ray.ray.intersectPlane(plane,hit)){
    const yPlane=new THREE.Plane(new THREE.Vector3(0,1,0),-0.3);
    if(!ray.ray.intersectPlane(yPlane,hit))return null;
  }
  return {x:hit.x,y:hit.y,z:hit.z};
}

export function dragThroughPoint(){
  // Shared point so drag motion and port positions stay on one consistent plane.
  return new THREE.Vector3(0.2,0.32,0.08);
}

export function rayFromPointer(camera,clientX,clientY,rect){
  const ndc=new THREE.Vector2(
    ((clientX-rect.left)/Math.max(1,rect.width))*2-1,
    -((clientY-rect.top)/Math.max(1,rect.height))*2+1
  );
  const origin=new THREE.Vector3();
  const direction=new THREE.Vector3();
  origin.setFromMatrixPosition(camera.matrixWorld);
  direction.set(ndc.x,ndc.y,0.5).unproject(camera).sub(origin).normalize();
  return {origin,direction,ndc:{x:ndc.x,y:ndc.y}};
}

export function pointerOnDragPlane(camera,clientX,clientY,rect,through=dragThroughPoint()){
  const {origin,direction}=rayFromPointer(camera,clientX,clientY,rect);
  const normal=new THREE.Vector3();
  camera.getWorldDirection(normal);
  const plane=new THREE.Plane().setFromNormalAndCoplanarPoint(normal,through);
  const hit=new THREE.Vector3();
  const ray=new THREE.Ray(origin,direction);
  if(!ray.intersectPlane(plane,hit))return null;
  return {x:hit.x,y:hit.y,z:hit.z};
}

export function pickPortByRay(origin,direction,state,{radiusScale=1.15}={}){
  if(!origin||!direction)return null;
  const ox=origin.x,oy=origin.y,oz=origin.z;
  const dx=direction.x,dy=direction.y,dz=direction.z;
  const taken=new Set(Object.values(state?.connections||{}));
  let best=null;
  let bestT=Infinity;
  for(const [id,spot] of Object.entries(LAYOUT.ports)){
    if(taken.has(id))continue;
    const r=(spot.radius||0.2)*radiusScale;
    const cx=spot.x-ox,cy=spot.y-oy,cz=spot.z-oz;
    const t=cx*dx+cy*dy+cz*dz;
    if(t<0)continue;
    const px=ox+dx*t,py=oy+dy*t,pz=oz+dz*t;
    const dist=Math.hypot(px-spot.x,py-spot.y,pz-spot.z);
    if(dist<=r&&t<bestT){
      bestT=t;
      best={type:'port',id,t,dist};
    }
  }
  return best;
}

export function pointerHitsPort(camera,clientX,clientY,rect,state){
  const ray=rayFromPointer(camera,clientX,clientY,rect);
  return pickPortByRay(ray.origin,ray.direction,state);
}

export function projectPointerFromWorld(camera,x,y,z,rect){
  const p=new THREE.Vector3(x,y,z).project(camera);
  return {
    clientX:rect.left+(p.x+1)*0.5*rect.width,
    clientY:rect.top+(1-p.y)*0.5*rect.height,
    ndc:{x:p.x,y:p.y,z:p.z}
  };
}
