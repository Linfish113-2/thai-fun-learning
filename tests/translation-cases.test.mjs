import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync(new URL('../quality/translation-golden-cases.json',import.meta.url),'utf8'));
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const line=html.split('\n').find(x=>x.startsWith('const DATA='));
const dictionary=JSON.parse(line.slice('const DATA='.length,-1));
const normThai=s=>String(s).replace(/\s/g,'').trim();
test('20 translation and analysis cases in 5 categories',()=>{
  assert.equal(data.cases.length,20);
  assert.equal(new Set(data.cases.map(x=>x.id)).size,20);
  assert.equal(new Set(data.cases.map(x=>x.category)).size,5);
});
test('Every reference belongs to the retained Thai corpus',()=>{
  for(const c of data.cases){
    const s=dictionary.sentences.find(v=>normThai(v.thai)===normThai(c.expectedThai));
    assert.ok(s,'Missing Thai reference '+c.id);
    assert.ok(c.input.length<=100&&c.input.length>0);
    assert.ok(['sentence','translate'].includes(c.mode));
    assert.match(c.referenceStatus,/native review pending/);
  }
});
test('All 15 Chinese cases map to sentences and 5 Thai cases retain the source',()=>{
  for(const c of data.cases){
    const s=dictionary.sentences.find(v=>v.thai===c.expectedThai);
    if(c.mode==='translate')assert.equal(c.input,s.zh,c.id);
    else assert.equal(c.input,s.thai,c.id);
  }
});
