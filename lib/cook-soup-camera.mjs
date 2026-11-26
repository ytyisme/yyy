import * as THREE from './three.module.js';
import {LAYOUT} from './cook-soup.mjs';

export function cookSceneTargets(kind='table'){
  if(kind==='table'){
    const {board,vegetable,knife}=LAYOUT.table;
    return {
      boardCenter:[board.x,0.08,board.z],
      veg:[vegetable.x,vegetable.y,vegetable.z],
      knife:[knife.x,knife.y,knife.z],
      boardLeft:[board.x-board.width/2,0.08,board.z],
      boardRight:[board.x+board.width/2,0.08,board.z]
    };
  }
  const {pot,pile,shovelHome,saltBox}=LAYOUT.pot;
  return {
    potCenter:[pot.x,pot.height*0.5,pot.z],
    potLeft:[pot.x-pot.radius,pot.height*0.5,pot.z],
    potRight:[pot.x+pot.radius,pot.height*0.5,pot.z],
    pile:[pile.x,pile.y,pile.z],
    shovelHome:[shovelHome.x,shovelHome.y,shovelHome.z],
    saltBox:[saltBox.x,saltBox.y,saltBox.z]
  };
}

export function fitCameraForCookScene(aspect,kind='table'){
  const wide=Math.max(0.45,Number(aspect)||1);
  const halfWidth=kind==='pot'?2.35:1.85;
  const fov=wide<1?54:42;
  const vFovRad=fov*Math.PI/180;
  const hFov=2*Math.atan(Math.tan(vFovRad/2)*wide);
  const dist=halfWidth/Math.tan(hFov/2);
  const z=Math.max(wide<1?(kind==='pot'?5.4:4.8):(kind==='pot'?4.8:4.2),dist*0.95);
  const y=wide<1?Math.max(3.1,z*0.56):Math.max(2.4,z*0.5);
  const lookY=kind==='pot'?0.26:0.16;
  return {
    aspect:wide,
    fov,
    near:0.1,
    far:50,
    position:{x:0,y,z},
    look:{x:0,y:lookY,z:0}
  };
}

export function applyCookCamera(camera,aspect,kind='table'){
  const fitted=fitCameraForCookScene(aspect,kind);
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

export function pointerOnPlane(camera,clientX,clientY,rect,planeY=LAYOUT.holdY){
  const ndc=new THREE.Vector2(
    ((clientX-rect.left)/Math.max(1,rect.width))*2-1,
    -((clientY-rect.top)/Math.max(1,rect.height))*2+1
  );
  const ray=new THREE.Raycaster();
  ray.setFromCamera(ndc,camera);
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0),-planeY);
  const hit=new THREE.Vector3();
  if(!ray.ray.intersectPlane(plane,hit))return null;
  return {x:hit.x,y:hit.y,z:hit.z};
}
