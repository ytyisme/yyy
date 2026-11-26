export const WORLD_LIMIT=12;
export const BLOCK_TYPES=['grass','dirt','stone','wood','leaf','sand','brick'];
const key=(x,y,z)=>`${x},${y},${z}`;
export function createWorld(){
 const world=new Map();
 for(let x=-WORLD_LIMIT;x<WORLD_LIMIT;x++)for(let z=-WORLD_LIMIT;z<WORLD_LIMIT;z++){
  world.set(key(x,-2,z),'bedrock');world.set(key(x,-1,z),((x+z)%9===0)?'sand':'grass');
 }
 for(const [x,z] of [[-7,-7],[5,-6],[-8,5],[8,7],[-2,-9],[9,-1]]){
  for(let y=0;y<3;y++)world.set(key(x,y,z),'wood');
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(let y=2;y<=3;y++){
   if((dx||dz)||y===3)world.set(key(x+dx,y,z+dz),'leaf');
  }
 }
 return world;
}
export function validBlock(x,y,z,type){return Number.isInteger(x)&&Number.isInteger(y)&&Number.isInteger(z)&&x>=-WORLD_LIMIT&&x<WORLD_LIMIT&&z>=-WORLD_LIMIT&&z<WORLD_LIMIT&&y>=-1&&y<16&&(type===null||BLOCK_TYPES.includes(type));}
export function changeBlock(world,x,y,z,type){if(!validBlock(x,y,z,type))return false;const k=key(x,y,z);if(type===null){if(!world.has(k))return false;world.delete(k);}else{if(world.has(k))return false;world.set(k,type);}return true;}
export function solid(world,x,y,z){return world.has(key(x,y,z));}
export function collides(world,x,y,z){
 const r=.28,eps=1e-5;
 for(let bx=Math.floor(x-r);bx<=Math.floor(x+r-eps);bx++)for(let bz=Math.floor(z-r);bz<=Math.floor(z+r-eps);bz++)for(let by=Math.floor(y+eps);by<=Math.floor(y+1.75-eps);by++){
  if(bx< -WORLD_LIMIT||bx>=WORLD_LIMIT||bz< -WORLD_LIMIT||bz>=WORLD_LIMIT||solid(world,bx,by,bz))return true;
 }
 return false;
}
export function loadWorld(raw){const world=createWorld();if(!raw)return world;try{const edits=JSON.parse(raw);if(!Array.isArray(edits)||edits.length>5000)return world;for(const e of edits){if(Array.isArray(e)&&e.length===4&&validBlock(...e)){const [x,y,z,type]=e;if(type===null)world.delete(key(x,y,z));else world.set(key(x,y,z),type);}}}catch{}return world;}
export function worldEdits(world){const base=createWorld(),all=new Set([...base.keys(),...world.keys()]),out=[];for(const k of all){const a=base.get(k),b=world.get(k);if(a===b)continue;const [x,y,z]=k.split(',').map(Number);if(validBlock(x,y,z,b||null))out.push([x,y,z,b||null]);}return out;}
