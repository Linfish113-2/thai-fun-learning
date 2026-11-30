import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const front=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
const coach=readFileSync(new URL('../cloudflare/ai-coach-worker.js',import.meta.url),'utf8');
const translator=readFileSync(new URL('../cloudflare/ai-translate-worker.js',import.meta.url),'utf8');
test('All JavaScript modules have valid syntax',()=>{
  assert.doesNotThrow(()=>new Function(front));
  assert.doesNotThrow(()=>new Function(coach.replace('export default','return ')));
  assert.doesNotThrow(()=>new Function(translator.replace('export default','return ')));
});
test('Detailed histories and accessible chart wired',()=>{
  for(const fragment of ['id="quizProgressChart"','quiz-history-entry','quiz-answer-row','loadMoreQuizHistory','function renderQuizProgress','answers.map((a,n)']){
    assert.ok(html.includes(fragment),'Missing history feature '+fragment);
  }
});
test('Voice speed and external fallback are explicit user choice',()=>{
  assert.ok(html.includes('id="slowRate"'));
  assert.ok(html.includes('value="0.50"'));
  assert.ok(html.includes('value="0.68"'));
  assert.ok(front.includes('Number(store.slowRate)===0.68?0.68:0.50'));
  assert.ok(front.includes('openExternalTTS'));
  assert.ok(front.includes('translate.google.com/?sl=th'));
  assert.ok(front.includes('window.open(url'));
});
test('AI failed request does not discard existing result',()=>{
  assert.ok(html.includes('id="aiStatus"'));
  const body=front.slice(front.indexOf('async function runOnlineAI('),front.indexOf('function analyze(){'));
  assert.ok(body.includes("aiStatus.textContent='即時 AI 暫時無法使用：'"));
  assert.ok(body.includes("showToast('AI 無法回應，舊內容已保留')"));
});
test('Dynamic quiz selects fixed bank words and generates fixed answer choices',()=>{
  assert.ok(front.includes('async function startAIQuiz()'));
  assert.ok(front.includes('new Set(payload.selected).size===5'));
  assert.ok(front.includes('WORDS[t]'));
  assert.ok(front.includes('quizItem(w,DATA.words)'));
  assert.ok(coach.includes("'/api/quiz','/api/plan','/api/explain'"));
  assert.ok(coach.includes('selectedFromAI(raw,input.candidates)'));
  assert.ok(coach.includes('AI 選題未通過固定詞庫驗證'));
});
test('Qwen experiment is explicit and cross-checks Gemma',()=>{
  assert.ok(front.includes("model:store.aiModel==='qwen'?'qwen':'gemma'"));
  assert.ok(translator.includes("QWEN_MODEL='@cf/qwen/qwen3.8-27b'"));
  assert.ok(translator.includes('if(selectedModel===QWEN_MODEL)'));
  assert.ok(translator.includes('ref.thai.replace'));
  assert.ok(translator.includes('Qwen 與 Gemma 翻譯不一致'));
});
test('Workers retain origin checks and platform rate limiting',()=>{
  assert.ok(coach.includes("origin!==ORIGIN"));
  assert.ok(translator.includes("origin!==ORIGIN"));
  for(const binding of ['COACH_LIMITER','COACH_GLOBAL'])assert.ok(coach.includes(binding));
  for(const binding of ['TRANSLATE_LIMITER','TRANSLATE_GLOBAL'])assert.ok(translator.includes(binding));
});
test('AI quiz validator rejects duplicate and unknown answers',()=>{
  const body=coach.slice(coach.indexOf('function validateQuiz('),coach.indexOf('async function generateAIQuiz('));
  const canonical=new Function(coach.slice(0,coach.indexOf('function validate('))+'return CANONICAL;')();
  const fn=new Function('clean','CANONICAL',body+'return {validateQuiz,selectedFromAI};')((v,n=80)=>typeof v==='string'?v.trim().slice(0,n):'',canonical);
  const candidates=['ฉัน','อยาก','ดื่ม','น้ำ','วันนี้','พรุ่งนี้'].map(thai=>({thai,zh:canonical[thai].zh,attempts:1,incorrect:0}));
  const valid=fn.validateQuiz({score:3,candidates});
  assert.equal(valid.candidates.length,6);
  const good=JSON.stringify({selected:candidates.slice(0,5).map(x=>x.thai)});
  assert.deepEqual(fn.selectedFromAI(good,candidates),candidates.slice(0,5).map(x=>x.thai));
  assert.equal(fn.selectedFromAI('{"selected":["ฉัน","ฉัน","ดื่ม","น้ำ","วันนี้"]}',candidates),null);
  assert.equal(fn.selectedFromAI('{"selected":["ฉัน","อยาก","ดื่ม","น้ำ","不存在"]}',candidates),null);
});
