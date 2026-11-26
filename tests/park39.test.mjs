import test from 'node:test';
import assert from 'node:assert/strict';
import {attractions,foods,nearby,ridePosition} from '../lib/park39.mjs';
import {createRoomCipher} from '../lib/room-crypto.mjs';
test('所有设施和美食可在附近找到，远处不能误触',()=>{assert.equal(attractions.length,5);for(const a of [...attractions,...foods])assert.equal(nearby(a.x,a.y),a);assert.equal(nearby(25,580),null)});
test('游乐设施动画可计算起点、途中和终点',()=>{for(const a of attractions){for(const t of [0,a.duration/2,a.duration]){const p=ridePosition(a.id,t);assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y));}}assert.equal(ridePosition('missing',0),null)});
test('大厅联机频道可加密并传递玩家乘坐状态',async()=>{const a=await createRoomCipher({code:'1ABC234D',id:'test-a',scope:'park39'}),b=await createRoomCipher({code:'1ABC234D',id:'test-b',scope:'park39'});assert.equal(a.topic,b.topic);assert.deepEqual(await b.open(await a.seal({type:'position',x:42,y:50,ride:'wheel'})),{type:'position',x:42,y:50,ride:'wheel',id:'test-a'});});
