export const stages=['打开卧室门','打开客厅灯','打开保险箱','拿出手机','回到卧室','钻进被窝'];
export const points=[{x:-0.7,z:0},{x:1.3,z:-2.7},{x:5.8,z:-2.2},{x:5.8,z:-2.2},{x:-1.2,z:0},{x:-5.2,z:-1.8}];
export function initial(){return {stage:0,alert:0,ended:false,won:false};}
export function progress(s){return Math.round(s.stage/stages.length*100);}
export function interact(s,index){if(s.ended||index!==s.stage||index===4)return false;s.stage++;s.alert=Math.min(100,s.alert+(index===0?3:index===1?5:index===2?5:2));if(s.alert>=100){s.ended=true;return true;}if(s.stage===stages.length){s.ended=true;s.won=true;}return true;}
export function update(s,dt,moving,x,z){if(s.ended)return; if(moving)s.alert=Math.min(100,s.alert+Math.max(0,Math.min(dt,.1))*.45);if(s.alert>=100){s.ended=true;return;}if(s.stage===4&&x<-1.05&&Math.abs(z)<1.2)s.stage=5;}
export function blocked(x,z,doorOpen){if(x< -6.7||x>6.7||z< -3.7||z>3.7)return true;if(Math.abs(x)<.25&&(Math.abs(z)>1||!doorOpen))return true;return false;}
export function waypoint(s,x,z){const t=points[Math.min(s.stage,5)];if(s.stage<4&&x<0&&t.x>0)return {x:0,z:0};if(s.stage>=4&&x>0&&t.x<0)return {x:0,z:0};return t;}
