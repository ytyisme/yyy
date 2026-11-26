/* Articulated, fully clothed adult guests; the scene owns one reusable renderer. */
const guestCanvas=document.getElementById('guest-canvas'),TH=globalThis.THREE;
const guestRenderer=new TH.WebGLRenderer({canvas:guestCanvas,alpha:true,antialias:true});
guestRenderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
const guestScene=new TH.Scene(),guestCamera=new TH.PerspectiveCamera(35,1,.1,50);
guestCamera.position.set(0,2.5,8);guestCamera.lookAt(0,2,0);
guestScene.add(new TH.HemisphereLight(0xffffff,0x786c60,2));
const guestLight=new TH.DirectionalLight(0xffffff,2);guestLight.position.set(3,6,4);guestScene.add(guestLight);
const guestRoot=new TH.Group();guestScene.add(guestRoot);
const styles=[{skin:0xe1ae88,hair:0x302018,robe:0xfaf5ea,style:0},{skin:0xd29975,hair:0x463125,robe:0xd3eaf4,style:1},{skin:0xb77e5c,hair:0x171410,robe:0xf3dfdf,style:2},{skin:0xf0c5a4,hair:0x7c5536,robe:0xe6e6ed,style:3},{skin:0x986547,hair:0x22201d,robe:0xdcebd9,style:4}];
let head,leftArm,rightArm,eyes=[],action='',actionUntil=0,lastWidth=0,lastHeight=0;
function shape(geometry,color,x,y,z,parent=guestRoot){const mesh=new TH.Mesh(geometry,new TH.MeshStandardMaterial({color,roughness:.78}));mesh.position.set(x,y,z);parent.add(mesh);return mesh;}
function buildGuest(index,gender){while(guestRoot.children.length)guestRoot.remove(guestRoot.children[0]);const s=styles[index];eyes=[];
  shape(new TH.CapsuleGeometry(.52,1.1,8,20),s.robe,0,1.65,0);shape(new TH.CylinderGeometry(.46,.61,1.25,24),s.robe,0,1.12,0);shape(new TH.BoxGeometry(1.05,.14,.58),0xffffff,0,1.65,.08);
  for(const side of [-1,1]){shape(new TH.CapsuleGeometry(.16,.65,6,12),s.skin,side*.23,.38,0);const arm=new TH.Group();arm.position.set(side*.55,2.12,0);guestRoot.add(arm);shape(new TH.CapsuleGeometry(.17,.7,6,12),s.robe,0,-.43,0,arm);shape(new TH.SphereGeometry(.15,16,12),s.skin,0,-.92,0,arm);if(side<0)leftArm=arm;else rightArm=arm;}
  head=new TH.Group();head.position.set(0,2.67,0);guestRoot.add(head);const face=shape(new TH.SphereGeometry(.38,24,18),s.skin,0,.14,0,head);face.scale.set(.84,1.08,.82);
  const hair=shape(new TH.SphereGeometry(.39,24,16),s.hair,0,.38,-.04,head);hair.scale.set(.88,s.style===3?.42:.55,.88);
  if(gender==='female'||s.style===3){const back=shape(new TH.CapsuleGeometry(.28,.5,8,16),s.hair,0,.05,-.22,head);back.scale.set(1,1.1,.65);}if(s.style===2){for(const x of [-.18,0,.18])shape(new TH.SphereGeometry(.13,12,10),s.hair,x,.48,.03,head);}
  for(const x of [-.12,.12]){const eye=shape(new TH.SphereGeometry(.025,10,8),0x29221e,x,.19,.307,head);eyes.push(eye);}shape(new TH.SphereGeometry(.035,10,8),s.skin,0,.08,.32,head);
  const mouth=shape(new TH.TorusGeometry(.08,.009,6,16,Math.PI),0x82504a,0,-.02,.31,head);mouth.rotation.z=Math.PI;
}
function sizeGuest(){const rect=guestCanvas.getBoundingClientRect();if(!rect.width||!rect.height||(rect.width===lastWidth&&rect.height===lastHeight))return;lastWidth=rect.width;lastHeight=rect.height;guestRenderer.setSize(rect.width,rect.height,false);guestCamera.aspect=rect.width/rect.height;guestCamera.updateProjectionMatrix();}window.addEventListener('resize',sizeGuest);
function animateGuest(now){sizeGuest();const t=now/1000,active=now<actionUntil;guestRoot.position.y=Math.sin(t*1.6)*.025;guestRoot.rotation.y=Math.sin(t*.7)*.07;head.rotation.z=Math.sin(t*1.1)*.045+(active&&action==='shampoo'?.09:0);head.rotation.x=active&&action==='shower'?.12:Math.sin(t*.8)*.025;leftArm.rotation.z=-.12+Math.sin(t*1.3)*.04+(active?.16:0);rightArm.rotation.z=.12-Math.sin(t*1.3)*.04-(active?.32:0);const blink=t%4<.12?.12:1;eyes.forEach(eye=>eye.scale.y=blink);guestRenderer.render(guestScene,guestCamera);requestAnimationFrame(animateGuest);}
globalThis.bathGuest={show(index,gender){buildGuest(index,gender);sizeGuest();},react(tool){action=tool;actionUntil=performance.now()+2400;}};buildGuest(0,'male');requestAnimationFrame(animateGuest);
