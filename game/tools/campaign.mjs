import assert from 'node:assert/strict';
import { openGame } from './lib.mjs';
const g=await openGame({menu:true,query:'q=low&d=easy'});
try {
  const p=g.page;
  await p.click('#campaign-open');
  assert.equal(await p.locator('#chapters > button:enabled').count(),1);
  await p.locator('#chapters > button').first().click();
  await p.waitForFunction(()=>window.__game?.flow.is('playing'),null,{timeout:150000});
  await p.evaluate(()=>{const m=window.__game.match;m.score.A=50;m.end()});
  await p.waitForSelector('#btn-again');
  assert.equal(await p.evaluate(()=>localStorage.getItem('js-campaign-v1')),'1');
  await p.click('#btn-again');
  await p.waitForFunction(()=>window.__game?.settings.chapter===1 && window.__game.flow.is('playing'),null,{timeout:150000});
  assert.equal(await p.evaluate(()=>window.__game.settings.map),'jungle-falls');
  assert.deepEqual(g.errors,[]);
  console.log('Campaign transition passed');
} finally { await g.close(); }
