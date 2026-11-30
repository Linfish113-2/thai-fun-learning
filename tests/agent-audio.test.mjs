import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
const worker=readFileSync(new URL('../cloudflare/ai-coach-worker.js',import.meta.url),'utf8');
const workerModule=new Function(worker.slice(0,worker.indexOf('export default'))+
  'return {validateExplanations,localWrongTips,validatePlan,validateQuiz,parseJSON};')();
test('Frontend / Worker syntax and routes',()=>{
  assert.doesNotThrow(()=>new Function(script));
  assert.doesNotThrow(()=>new Function(worker.replace('export default','return ')));
  for(const route of ['/api/coach','/api/quiz','/api/plan','/api/explain'])assert.ok(worker.includes(route));
});
test('Five-question listening controls exist BEFORE answer choices and have slow replay',()=>{
  const render=script.slice(script.indexOf('function renderQuiz(){'),script.indexOf('function renderQuizProgress(){'));
  assert.ok(render.includes('aria-label="播放第'));
  assert.ok(render.includes('▶ 聽題目'));
  assert.ok(render.includes('◁ 慢速聽題'));
  assert.ok(render.indexOf('▶ 聽題目')<render.lastIndexOf('<div class="choices">'));
  assert.ok(script.includes("QUIZ_AUDIO_FILES[thai]?playQuizClip(thai,false):tts(thai,false)"));
  assert.ok(script.includes("QUIZ_AUDIO_FILES[thai]?playQuizClip(thai,true):tts(thai,true)"));
  assert.ok(script.includes("utter.lang='th-TH'"));
});
test('Model explanations require canonical Thai words and known correct answers',()=>{
  assert.ok(worker.includes('const CANONICAL='));
  const good=workerModule.validateExplanations({wrong:[{thai:'ฉัน',picked:'今天'}]});
  assert.equal(good.wrong[0].correct,'我');
  assert.equal(workerModule.localWrongTips(good.wrong)[0].thai,'ฉัน');
  assert.throws(()=>workerModule.validateExplanations({wrong:[{thai:'ฉัน',picked:'我'}]}));
  assert.throws(()=>workerModule.validateExplanations({wrong:[{thai:'ปลอม',picked:'今天'}]}));
  assert.throws(()=>workerModule.validateExplanations({wrong:[{thai:'ฉัน',picked:'今天'},{thai:'ฉัน',picked:'今天'}]}));
});
test('Multi-step planner validates score and examples from existing corpus',()=>{
  const w=JSON.parse(html.split('\n').find(x=>x.startsWith('const DATA=')).slice(11,-1));
  const data={score:2,candidates:w.words.slice(0,8).map(x=>({thai:x.thai,zh:x.zh,attempts:0,incorrect:0})),sentences:w.sentences.slice(0,4).map(x=>({thai:x.thai,zh:x.zh}))};
  const result=workerModule.validatePlan(data);
  assert.equal(result.candidates.length,8);
  assert.equal(result.sentences.length,4);
  assert.throws(()=>workerModule.validatePlan({...data,sentences:[{thai:'ฉันปลอม',zh:'不存在'}]}));
  assert.throws(()=>workerModule.validatePlan({...data,candidates:data.candidates.map(x=>({...x,zh:'隨意修改'}))}));
  assert.throws(()=>workerModule.validatePlan({...data,score:6}));
});
test('2/5 demonstration never writes to the current user storage',()=>{
  const demo=script.slice(script.indexOf('function showTwoOfFiveDemo(){'),script.indexOf('function startDemoReview(){'));
  assert.ok(demo.includes('getReviewPlan(demoStore)'));
  assert.ok(demo.includes("score:2"));
  assert.ok(demo.includes("sample.slice(0,3)"));
  assert.ok(!demo.includes('persist()'));
  assert.ok(html.includes('id="demo2of5"'));
});
test('AI explanations show at least one safe local fallback on network issues',()=>{
  assert.ok(script.includes('async function explainWrongAnswers()'));
  assert.ok(script.includes('quizExplanationPanel'));
  assert.ok(script.includes('固定詞庫錯題提示'));
  assert.ok(script.includes('quiz.explanations=items'));
  assert.ok(script.includes("store.quizHistory[0].explanations=items"));
});
test('Multi-step agent integrates model proposal, validation and reflection',()=>{
  assert.ok(worker.includes("tool:'read_wrong_answers'"));
  assert.ok(worker.includes("tool:'find_example_sentences'"));
  assert.ok(worker.includes("tool:'build_study_plan'"));
  assert.ok(worker.includes("tool:'model_propose_plan'"));
  assert.ok(worker.includes("tool:'reflect_and_validate'"));
  assert.ok(worker.includes('modelReviewed:reviewed'));
  assert.ok(script.includes('async function requestDeepPlan()'));
  assert.ok(script.includes('AI 多步驟規劃並測驗'));
});


test('All 50 quiz terms map to real WAV asset paths with safe playback fallback',()=>{
  const data=JSON.parse(html.split('\n').find(x=>x.startsWith('const DATA=')).slice(11,-1));
  assert.equal(data.words.length,50);
  assert.ok(script.includes("const QUIZ_AUDIO_FILES=Object.fromEntries(DATA.words.map((w,i)"));
  assert.ok(script.includes("'audio/word-'+String(i+1).padStart(2,'0')+'.wav'"));
  assert.ok(script.includes("new Audio(file)"));
  assert.ok(script.includes('clip.onerror=fallback'));
  assert.ok(script.includes('tts(thai,slow)'));
  assert.ok(html.includes('data-quiz-audio='));
  assert.ok(html.includes('data-quiz-audio-slow='));
});
test('Repeatable audio generation includes 50 words and noncommercial source license',()=>{
  const source=readFileSync(new URL('../scripts/generate_thai_audio.py',import.meta.url),'utf8');
  const workflow=readFileSync(new URL('../.github/workflows/thai-audio.yml',import.meta.url),'utf8');
  assert.ok(source.includes('facebook/mms-tts-tha'));
  assert.ok(source.includes('CC BY-NC 4.0'));
  assert.ok(source.includes('assert len(words) == 50'));
  assert.ok(workflow.includes('python scripts/generate_thai_audio.py'));
  assert.ok(workflow.includes('contents: write'));
});
