import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {demoFrame,routePoint,EXAMPLE,DURATION} from '../smart/checkout-demo.mjs';
test('Cobalt example follows the exact twelve-second stage boundaries and loops',()=>{
 assert.equal(DURATION,12000);
 for(const [time,stage] of [[0,0],[2499,0],[2500,1],[5999,1],[6000,2],[8999,2],[9000,3],[11999,3],[12000,0],[14500,1]])assert.equal(demoFrame(time).stage,stage);
 assert.deepEqual(demoFrame(12000),demoFrame(0));assert.deepEqual(demoFrame(6000).progress,[1,1,0,0]);
});
test('Cobalt example paths converge progressively to one settlement destination',()=>{
 for(let i=0;i<3;i++){assert.deepEqual(routePoint(i,1),{x:220,y:66});assert.equal(routePoint(i,0).x,0);assert(routePoint(i,.5).x>0&&routePoint(i,.5).x<220)}
 assert.deepEqual(EXAMPLE.map(a=>a.equivalent),['3.00','4.00','3.00']);assert(Object.isFrozen(EXAMPLE)&&EXAMPLE.every(Object.isFrozen));
});
test('Cobalt demonstration remains independent of payment, wallet, network and persistent state',()=>{
 const code=fs.readFileSync('smart/checkout-demo.mjs','utf8');
 assert(!/\b(fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|Freighter|StellarSdk)\s*[.(]/.test(code));
 assert(!/^import\s/m.test(code));
 const css=fs.readFileSync('smart/cobalt.css','utf8');assert(css.includes('prefers-reduced-motion'));assert(css.includes('pointer-events:none'));assert(css.includes('animation-play-state:paused'));
});
