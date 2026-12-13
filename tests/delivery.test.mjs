import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const asset=path=>readFileSync(new URL('../dist/client/'+path,import.meta.url));

test('the scene is preloaded once, never the tree or atlases',()=>{
  const html=asset('index.html').toString();
  const imports=Array.from(html.matchAll(/<link rel="modulepreload"[^>]+href="\/([^"]+)"/g),m=>m[1]);
  for(const prefix of ['main']){
    const chunk=imports.filter(path=>path.startsWith('assets/'+prefix+'-'));
    assert.equal(chunk.length,1,prefix);
    assert.ok(asset(chunk[0]).length);
  }
  assert.doesNotMatch(html,/aurora-christmas-tree\.html|\/stickers\/|\/music-covers\//);
  assert.equal((html.match(/href="\/planets\/earth/g)||[]).length,4);
});

test('each original sticker atlas has a smaller lossless WebP with unchanged UV dimensions',()=>{
  for(const category of ['planet','argentina','stranger']){
    const prefix='stickers/'+category+'-atlas';
    const png=asset(prefix+'.png'),webp=asset(prefix+'.webp');
    assert.equal(webp.toString('ascii',8,16),'WEBPVP8L');
    assert.equal(webp[20],0x2f);
    const bits=webp.readUInt32LE(21);
    assert.equal(1+(bits&0x3fff),png.readUInt32BE(16));
    assert.equal(1+((bits>>>14)&0x3fff),png.readUInt32BE(20));
    assert.ok(webp.length<png.length,category);
  }
});
