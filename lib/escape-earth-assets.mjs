export const ESCAPE_ASSET_DIR="assets/season3/escape-earth/";

export const ESCAPE_ASSETS={
  earth:ESCAPE_ASSET_DIR+"earth-land-shallow-topo-2048.png",
  moon:ESCAPE_ASSET_DIR+"moon-lroc-color-2k.jpg",
  env:ESCAPE_ASSET_DIR+"dikhololo-night-1k.hdr",
  asphalt:{map:"asphalt-diff.jpg",normal:"asphalt-nor.jpg",rough:"asphalt-rough.jpg"},
  concrete:{map:"concrete-diff.jpg",normal:"concrete-nor.jpg",rough:"concrete-rough.jpg"},
  wall:{map:"wall-diff.jpg",normal:"wall-nor.jpg",rough:"wall-rough.jpg"},
  brick:{map:"brick-diff.jpg",normal:"brick-nor.jpg",rough:"brick-rough.jpg"},
  metal:{map:"metal-diff.jpg",normal:"metal-nor.jpg",rough:"metal-rough.jpg"}
};

function texPath(file){
  return file.includes("/")?file:ESCAPE_ASSET_DIR+file;
}

function configureColor(THREE,tex,repeat=1){
  if(!tex)return tex;
  if("SRGBColorSpace" in THREE)tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=8;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  if(repeat!==1)tex.repeat.set(repeat,repeat);
  tex.needsUpdate=true;
  return tex;
}

function configureLinear(THREE,tex,repeat=1){
  if(!tex)return tex;
  if("NoColorSpace" in THREE)tex.colorSpace=THREE.NoColorSpace;
  tex.anisotropy=8;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  if(repeat!==1)tex.repeat.set(repeat,repeat);
  tex.needsUpdate=true;
  return tex;
}

function loadOne(loader,url){
  return new Promise((resolve,reject)=>{
    loader.load(url,resolve,undefined,()=>reject(new Error("load-failed "+url)));
  });
}

function flattenEarth(THREE,tex){
  const img=tex.image;
  if(!img||typeof document==="undefined"){
    configureColor(THREE,tex,1);
    if(tex.wrapS!==undefined){tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;}
    return tex;
  }
  const c=document.createElement("canvas");
  c.width=img.width||2048;c.height=img.height||1024;
  const ctx=c.getContext("2d");
  const g=ctx.createLinearGradient(0,0,0,c.height);
  g.addColorStop(0,"#c9dbeb");
  g.addColorStop(0.12,"#0b3b75");
  g.addColorStop(0.5,"#0a4a86");
  g.addColorStop(0.88,"#0b3b75");
  g.addColorStop(1,"#d7e4f0");
  ctx.fillStyle=g;
  ctx.fillRect(0,0,c.width,c.height);
  ctx.drawImage(img,0,0,c.width,c.height);
  const out=new THREE.CanvasTexture(c);
  configureColor(THREE,out,1);
  out.wrapS=out.wrapT=THREE.ClampToEdgeWrapping;
  tex.dispose();
  return out;
}

export function paintCloudLayer(ctx,s){
  ctx.clearRect(0,0,s,s);
  for(let i=0;i<70;i++){
    const x=((i*97)%100)/100*s, y=(((i*53)+17)%100)/100*s;
    const r=(0.04+((i*13)%9)/100)*s;
    const grd=ctx.createRadialGradient(x,y,0,x,y,r);
    grd.addColorStop(0,`rgba(255,255,255,${0.22+((i*7)%10)/40})`);
    grd.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle=grd;
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
}

export function makeMoonBump(THREE,colorTex){
  const img=colorTex&&colorTex.image;
  if(!img||typeof document==="undefined")return null;
  const w=img.width||1024,h=img.height||512;
  const c=document.createElement("canvas");
  c.width=w;c.height=h;
  const ctx=c.getContext("2d");
  ctx.drawImage(img,0,0,w,h);
  const tex=new THREE.CanvasTexture(c);
  configureLinear(THREE,tex,1);
  tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping;
  return tex;
}

export async function loadEscapeTextures(THREE,{RGBELoaderClass=null}={}){
  const loaded={ok:true,failed:[],maps:{}};
  const loader=new THREE.TextureLoader();
  async function color(file,repeat=1){
    const tex=configureColor(THREE,await loadOne(loader,texPath(file)),repeat);
    return tex;
  }
  async function linear(file,repeat=1){
    return configureLinear(THREE,await loadOne(loader,texPath(file)),repeat);
  }
  async function pbr(spec,repeat){
    const out={};
    try{out.map=await color(spec.map,repeat);}catch(e){loaded.failed.push(spec.map);loaded.ok=false;}
    try{out.normalMap=await linear(spec.normal,repeat);}catch(e){loaded.failed.push(spec.normal);loaded.ok=false;}
    try{out.roughnessMap=await linear(spec.rough,repeat);}catch(e){loaded.failed.push(spec.rough);loaded.ok=false;}
    return out;
  }
  try{
    const earth=await loadOne(loader,ESCAPE_ASSETS.earth);
    loaded.maps.earth=flattenEarth(THREE,earth);
  }catch(e){loaded.failed.push(ESCAPE_ASSETS.earth);loaded.ok=false;}
  try{
    loaded.maps.moon=configureColor(THREE,await loadOne(loader,ESCAPE_ASSETS.moon),1);
    loaded.maps.moon.wrapS=loaded.maps.moon.wrapT=THREE.ClampToEdgeWrapping;
    loaded.maps.moonBump=makeMoonBump(THREE,loaded.maps.moon);
  }catch(e){loaded.failed.push(ESCAPE_ASSETS.moon);loaded.ok=false;}
  loaded.maps.asphalt=await pbr(ESCAPE_ASSETS.asphalt,8);
  loaded.maps.concrete=await pbr(ESCAPE_ASSETS.concrete,6);
  loaded.maps.wall=await pbr(ESCAPE_ASSETS.wall,3);
  loaded.maps.brick=await pbr(ESCAPE_ASSETS.brick,3);
  loaded.maps.metal=await pbr(ESCAPE_ASSETS.metal,4);
  if(RGBELoaderClass){
    try{
      const rgbe=new RGBELoaderClass();
      loaded.maps.env=await loadOne(rgbe,ESCAPE_ASSETS.env);
    }catch(e){loaded.failed.push(ESCAPE_ASSETS.env);}
  }
  return loaded;
}
