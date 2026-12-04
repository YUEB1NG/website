import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ObjectCaption} from '../src/object-caption.ts';

test('caption changes only after the 180 ms outgoing fade',()=>{
 const c=new ObjectCaption();
 assert.deepEqual(c.update('gem',0),{text:'',opacity:0});
 assert.deepEqual(c.update('gem',180),{text:'gem',opacity:1});
 assert.deepEqual(c.update('rocket',500),{text:'gem',opacity:0});
 assert.deepEqual(c.update('rocket',679),{text:'gem',opacity:0});
 assert.deepEqual(c.update('rocket',680),{text:'rocket',opacity:1});
});
test('closing or changing the destination cannot leave a stale timed label',()=>{
 const c=new ObjectCaption();c.update('gem',0);c.update('gem',180);
 c.update('rocket',500);assert.deepEqual(c.update('',550),{text:'',opacity:0});
 assert.deepEqual(c.update('',1000),{text:'',opacity:0});
 c.update('phone',1100);c.update('coffee',1200);
 assert.equal(c.update('coffee',1300).text,'');
 assert.deepEqual(c.update('coffee',1380),{text:'coffee',opacity:1});
});
test('reduced motion changes labels immediately',()=>{
 const c=new ObjectCaption();
 assert.deepEqual(c.update('gem',0,true),{text:'gem',opacity:1});
 assert.deepEqual(c.update('rocket',1,true),{text:'rocket',opacity:1});
});
