import { AREA, KITCHEN_FOCUS, noodleFocusTargets, noodleTargets } from './noodle-stand.mjs';

export function boundingOf(points){
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const p of points){
    if(p.x<minX)minX=p.x; if(p.x>maxX)maxX=p.x;
    if(p.y<minY)minY=p.y; if(p.y>maxY)maxY=p.y;
    if(p.z<minZ)minZ=p.z; if(p.z>maxZ)maxZ=p.z;
  }
  return {minX,maxX,minY,maxY,minZ,maxZ,cx:(minX+maxX)/2,cy:(minY+maxY)/2,cz:(minZ+maxZ)/2,halfW:Math.max((maxX-minX)/2,0.6),halfH:Math.max((maxY-minY)/2,0.5),halfD:Math.max((maxZ-minZ)/2,0.6)};
}

export function fitCameraForNoodleStand(camera,width,height,area=AREA.kitchen,focus=KITCHEN_FOCUS.all){
  const aspect=Math.max(width,1)/Math.max(height,1);
  const pts=(area===AREA.kitchen)?noodleFocusTargets(focus||KITCHEN_FOCUS.all):noodleTargets(area);
  const box=boundingOf(pts);
  const portrait=aspect<1;
  const wide=box.halfW>2.2;
  const fov=portrait?(wide?58:54):(wide?46:42);
  const vFov=fov*Math.PI/180;
  const hFov=2*Math.atan(Math.tan(vFov/2)*aspect);
  const pad=portrait?1.42:1.26;
  const distV=(box.halfH+0.35)/Math.tan(vFov/2);
  const distH=(box.halfW+0.35)/Math.tan(hFov/2);
  const dist=Math.max(distV,distH,2.4)*pad;
  const yOff=portrait?1.35:1.05;
  const lookY=box.cy+0.12;
  camera.fov=fov;
  camera.near=0.1;
  camera.far=50;
  camera.aspect=aspect;
  camera.position.set(box.cx, box.cy+yOff, box.cz+dist);
  camera.lookAt(box.cx, lookY, box.cz);
  if(typeof camera.updateProjectionMatrix==='function')camera.updateProjectionMatrix();
  return {aspect,fov,dist,cx:box.cx,cy:box.cy,cz:box.cz,lookY,portrait};
}

export function projectPoint(camera,point,width,height){
  const w=Math.max(width,1),h=Math.max(height,1);
  const m=camera.matrixWorldInverse||null;
  // Use a minimal projection if three's project is available
  if(typeof point.project==='function'&&camera){
    const v=point.clone?point.clone():{x:point.x,y:point.y,z:point.z,project(c){return this;}};
  }
  if(typeof camera.updateMatrixWorld==='function')camera.updateMatrixWorld(true);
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
  if(cw===0)return null;
  const ndcX=cx/cw, ndcY=cy/cw, ndcZ=cz/cw;
  return {ndcX,ndcY,ndcZ,x:(ndcX*0.5+0.5)*w,y:(-ndcY*0.5+0.5)*h,visible:ndcX>=-1&&ndcX<=1&&ndcY>=-1&&ndcY<=1&&ndcZ>=-1&&ndcZ<=1};
}

export function allTargetsVisible(camera,width,height,area=AREA.kitchen,margin=0.02,focus=KITCHEN_FOCUS.all){
  const pts=(area===AREA.kitchen)?noodleFocusTargets(focus||KITCHEN_FOCUS.all):noodleTargets(area);
  const hits=pts.map(pt=>projectPoint(camera,pt,width,height));
  const ok=hits.every(hit=>hit&&hit.ndcX>=-1+margin&&hit.ndcX<=1-margin&&hit.ndcY>=-1+margin&&hit.ndcY<=1-margin);
  return {ok,hits};
}
