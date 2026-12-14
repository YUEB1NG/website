import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';

const text=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const tree=text('public/aurora-christmas-tree.html');

test('tree is never embedded or preloaded by the initial document',()=>{
  const home=text('index.html');
  assert.match(home,/<button id="tree-toggle"[^>]+>Hi <span id="there">There\.<\/span>/);
  assert.doesNotMatch(home,/aurora-christmas-tree\.html|<iframe\b/i);
  assert.match(text('src/aurora.ts'),/['"]\/aurora-christmas-tree\.html['"]/);
});

test('aurora contains local renderers but no player, media or external scripts',()=>{
  const scripts=[...tree.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)];
  for(const [,body] of scripts)new Script(body); // syntax only; never execute a supplied script here
  assert.match(tree,/<canvas\b[^>]*\bid=["']tree-canvas["']/);
  assert.match(tree,/function startFullTree\(/);
  assert.match(tree,/function startCompatibleTree\(/);
  assert.match(tree,/parent\.postMessage\(/);
  assert.match(tree,/['"]ready['"]/);
  assert.doesNotMatch(tree,/<(?:audio|button|video|iframe)\b|<script\b[^>]*\bsrc\s*=|data:audio|initSoundtrack|replayButton|music-toggle/i);
});

test('only the bottom prism is an exit, with an accessible keyboard target',()=>{
  const js=text('src/aurora.ts');
  assert.doesNotMatch(js,/dialog\.addEventListener\(['"]click['"],\s*close\)|location\.assign\(/);
  assert.match(js,/aurora:close/);
  assert.match(tree,/aurora-dome/);
  assert.match(tree,/aurora-signature/);
  assert.match(tree,/pointerdown/);
  assert.match(tree,/pointerup/);
  assert.match(tree,/pointercancel/);
  assert.match(tree,/function treeArcLayout\(/);
  assert.match(tree,/function createTreePrism\(/);
  assert.match(tree,/function drawCompatiblePrism\(/);
  assert.doesNotMatch(tree,/function drawCompatiblePrism\(\)\{\}/);
  const markup=tree.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
  assert.doesNotMatch(markup,/<(?:button|a|form|input)\b|Tap to start|code-panel|noel\.js/i);
});
