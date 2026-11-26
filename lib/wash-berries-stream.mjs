import * as THREE from './three.module.js';

export const STREAM_TOP_NDC_Y=0.96;
export const STREAM_APPEARANCE={
  color:0x1f9fff,
  opacity:0.9,
  emissive:0x0b6ec8,
  emissiveIntensity:0.55,
  radiusTop:0.085,
  radiusBottom:0.12,
  transparent:true,
  depthWrite:false,
  renderOrder:10,
  transmission:0
};
export const BASIN_WATER_APPEARANCE={
  color:0x2b9de0,
  opacity:0.62,
  emissive:0x0a5f96,
  emissiveIntensity:0.2,
  transparent:true,
  depthWrite:false,
  renderOrder:5,
  transmission:0
};

const _near=new THREE.Vector3();
const _far=new THREE.Vector3();
const _up=new THREE.Vector3(0,1,0);

export function fitCameraForWashScene(aspect){
  const wide=Math.max(0.45,Number(aspect)||1);
  const halfWidth=2.22;
  const fov=wide<1?52:42;
  const vFovRad=fov*Math.PI/180;
  const hFov=2*Math.atan(Math.tan(vFovRad/2)*wide);
  const dist=halfWidth/Math.tan(hFov/2);
  const z=Math.max(wide<1?5.2:4.6, dist*0.95);
  const y=wide<1?Math.max(3.2,z*0.54):Math.max(2.5,z*0.48);
  return {
    aspect:wide,
    fov,
    near:0.1,
    far:50,
    position:{x:0,y,z},
    look:{x:0,y:0.28,z:0.05}
  };
}

export function applyFittedCamera(camera,aspect,orbitYaw=0){
  const fitted=fitCameraForWashScene(aspect);
  camera.fov=fitted.fov;
  camera.near=fitted.near;
  camera.far=fitted.far;
  camera.aspect=fitted.aspect;
  camera.position.set(fitted.position.x,fitted.position.y,fitted.position.z);
  const pivot=new THREE.Vector3(fitted.look.x,fitted.look.y,fitted.look.z);
  if(orbitYaw){
    const radius=camera.position.distanceTo(pivot);
    camera.position.x=pivot.x+Math.sin(orbitYaw)*radius*0.85;
    camera.position.z=pivot.z+Math.cos(orbitYaw)*radius;
  }
  camera.lookAt(pivot);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  return fitted;
}

export function computeFaucetStream(camera,layout,waterLevel=0,topNdcY=STREAM_TOP_NDC_Y){
  const basin=layout.dirty;
  const bottomY=basin.y+Math.max(0.08,Math.min(1,Number(waterLevel)||0)*basin.height);
  const bottom=new THREE.Vector3(basin.x,bottomY,basin.z);
  const bottomNdc=bottom.clone().project(camera);
  _near.set(bottomNdc.x,topNdcY,-1).unproject(camera);
  _far.set(bottomNdc.x,topNdcY,1).unproject(camera);
  const vx=_far.x-_near.x, vy=_far.y-_near.y, vz=_far.z-_near.z;
  const cam=camera.position;
  const nx=cam.x-basin.x, nz=cam.z-basin.z;
  const nlen=Math.hypot(nx,nz)||1;
  const denom=(nx/nlen)*vx+(nz/nlen)*vz;
  let top;
  if(Math.abs(denom)<1e-6){
    top=new THREE.Vector3(basin.x,basin.y+basin.height+2.4,basin.z);
  }else{
    const t=((nx/nlen)*(basin.x-_near.x)+(nz/nlen)*(basin.z-_near.z))/denom;
    top=new THREE.Vector3(_near.x+t*vx,_near.y+t*vy,_near.z+t*vz);
  }
  if(top.y<bottom.y+0.45){
    top=new THREE.Vector3(basin.x,bottom.y+1.8,basin.z);
  }
  const mid=top.clone().add(bottom).multiplyScalar(0.5);
  const length=Math.max(0.25,top.distanceTo(bottom));
  const direction=bottom.clone().sub(top);
  if(direction.lengthSq()===0)direction.set(0,-1,0);
  else direction.normalize();
  const quaternion=new THREE.Quaternion().setFromUnitVectors(_up,direction);
  return {
    top,
    bottom,
    mid,
    length,
    quaternion,
    bottomNdc,
    topNdc:top.clone().project(camera),
    midNdc:mid.clone().project(camera)
  };
}

export function placeStreamMesh(mesh,stream){
  mesh.position.copy(stream.mid);
  mesh.scale.set(1,stream.length,1);
  mesh.quaternion.copy(stream.quaternion);
  mesh.visible=true;
}

export function inNdcView(ndc,margin=1){
  return Math.abs(ndc.x)<=margin&&Math.abs(ndc.y)<=margin&&ndc.z>=-1&&ndc.z<=1;
}
