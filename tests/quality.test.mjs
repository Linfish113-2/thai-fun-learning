import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script,'Main inline script exists');
const dataLine=script.split('\n').find(x=>x.startsWith('const DATA='));
const DATA=JSON.parse(dataLine.slice('const DATA='.length,-1));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shuffle=a=>[...a].reverse();
const normalized=s=>s.normalize('NFKC').replace(/[\s。！？!?.,，、；;]+/g,'').toLowerCase();
const blankStore=()=>({favorites:[],history:[],quizHistory:[],wrong:[],wordStats:{}});
function makeReview(store){
  const body=script.slice(script.indexOf('function getReviewPlan(){'),script.indexOf('function quizItem(w,all){'));
  return new Function('DATA','store','esc','$','showToast',body+
    '\nreturn {getReviewPlan,getLinkedSentences,getStudyTip};'
  )(DATA,store,esc,()=>({}),()=>{});
}
function makeQuiz(store,review){
  const body=script.slice(script.indexOf('function quizItem(w,all){'),script.indexOf('function renderQuiz(){'));
  return new Function(
    'DATA','store','shuffle','normalized','persist','renderQuiz','renderReviewPanel','navigate','showToast','getReviewPlan',
    'const $=()=>null;\nlet quiz=null;\n'+body+'\nreturn {startQuiz,startPersonalQuiz,chooseAnswer,nextQuestion,peek:()=>quiz};'
  )(DATA,store,shuffle,normalized,()=>true,()=>{},()=>{},()=>{},()=>{},review.getReviewPlan);
}
test('HTML JavaScript syntax',()=>assert.doesNotThrow(()=>new Function(script)));
test('preserves 50 unique words and 15 sentences with dictionary tokens',()=>{
  assert.equal(DATA.words.length,50);
  assert.equal(DATA.sentences.length,15);
  const known=new Set(DATA.words.map(x=>x.thai));
  assert.equal(known.size,50);
  for(const word of DATA.words)assert.ok(word.thai&&word.zh&&word.en&&word.roman);
  for(const sentence of DATA.sentences){
    assert.ok(sentence.thai&&sentence.zh&&Array.isArray(sentence.tokens));
    for(const token of sentence.tokens){
      assert.ok(known.has(token),'Unknown sentence token: '+token);
      assert.ok(sentence.thai.includes(token),'Missing written token '+token);
    }
  }
});
test('quiz answer choices are unique and include the verified glossary answer once',()=>{
  for(const word of DATA.words){
    const all=DATA.words.filter(x=>x.thai!==word.thai&&x.zh!==word.zh&&normalized(x.zh)!==normalized(word.zh));
    const alternatives=all.slice(0,2);
    const choices=[word.zh,...alternatives.map(x=>x.zh)];
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(normalized)).size,3);
  }
});
test('empty user receives five unique words, three scored situations',()=>{
  const store=blankStore();
  const r=makeReview(store);
  const first=r.getReviewPlan();
  assert.equal(first.items.length,5);
  assert.equal(new Set(first.items.map(x=>x.thai)).size,5);
  for(const score of [0,1,2,3,4,5]){
    store.quizHistory=[{score}];
    const p=r.getReviewPlan();
    assert.equal(p.items.length,5);
    assert.equal(new Set(p.items.map(x=>x.thai)).size,5);
  }
});
test('sentence recommendations are anchored to matching Thai tokens',()=>{
  const store=blankStore(),r=makeReview(store);
  const plan=r.getReviewPlan();
  const linked=r.getLinkedSentences(plan);
  assert.ok(linked.length<=3);
  for(const entry of linked){
    assert.ok(entry.matched.length>0);
    for(const word of entry.matched)assert.ok(entry.sentence.tokens.includes(word.thai));
  }
});
test('2/5 quiz preserves three mistakes, prevents double scoring, and prioritizes them',()=>{
  const store=blankStore(),r=makeReview(store),q=makeQuiz(store,r);
  q.startPersonalQuiz();
  assert.equal(q.peek().questions.length,5);
  const wrong=[];
  for(let i=0;i<5;i++){
    const item=q.peek().questions[i];
    const picked=i<3?item.choices.findIndex(x=>x!==item.answer):item.choices.indexOf(item.answer);
    q.chooseAnswer(picked);
    if(i<3)wrong.push(item.thai);
    q.chooseAnswer(picked); // Must not count twice.
    assert.equal(store.wordStats[item.thai].attempts,1);
    q.nextQuestion();
  }
  assert.equal(store.quizHistory[0].score,2);
  assert.equal(store.quizHistory[0].answers.length,5);
  const next=r.getReviewPlan();
  assert.equal(next.score,2);
  assert.equal(next.weakCount,3);
  for(const thai of wrong)assert.ok(next.items.some(w=>w.thai===thai));
  q.startPersonalQuiz();
  assert.equal(new Set(q.peek().questions.map(x=>x.thai)).size,5);
});
test('legacy storage key remains unchanged',()=>{
  assert.ok(script.includes("const STORAGE='thaifun-first-alpha-v1';"));
  assert.ok(script.includes('wordStats:{}'));
});
test('advanced features are wired to user actions',()=>{
  for(const marker of ['id="personalReviewArea"','id="coachOutput"','id="wordProgressList"','id="exportLearningData"','function getLinkedSentences(','async function askCoach()','function exportLearningData()','function renderWordProgress()','t.id===\'askAICoach\'','API_COACH=']){
    assert.ok(html.includes(marker),'Missing '+marker);
  }
});
,
    'let quiz=null;\n'+body+'\nreturn {startQuiz,startPersonalQuiz,chooseAnswer,nextQuestion,peek:()=>quiz};'
  )(DATA,store,shuffle,normalized,()=>true,()=>{},()=>{},()=>{},()=>{},review.getReviewPlan);
}
test('HTML JavaScript syntax',()=>assert.doesNotThrow(()=>new Function(script)));
test('preserves 50 unique words and 15 sentences with dictionary tokens',()=>{
  assert.equal(DATA.words.length,50);
  assert.equal(DATA.sentences.length,15);
  const known=new Set(DATA.words.map(x=>x.thai));
  assert.equal(known.size,50);
  for(const word of DATA.words)assert.ok(word.thai&&word.zh&&word.en&&word.roman);
  for(const sentence of DATA.sentences){
    assert.ok(sentence.thai&&sentence.zh&&Array.isArray(sentence.tokens));
    for(const token of sentence.tokens){
      assert.ok(known.has(token),'Unknown sentence token: '+token);
      assert.ok(sentence.thai.includes(token),'Missing written token '+token);
    }
  }
});
test('quiz answer choices are unique and include the verified glossary answer once',()=>{
  for(const word of DATA.words){
    const all=DATA.words.filter(x=>x.thai!==word.thai&&x.zh!==word.zh&&normalized(x.zh)!==normalized(word.zh));
    const alternatives=all.slice(0,2);
    const choices=[word.zh,...alternatives.map(x=>x.zh)];
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(normalized)).size,3);
  }
});
test('empty user receives five unique words, three scored situations',()=>{
  const store=blankStore();
  const r=makeReview(store);
  const first=r.getReviewPlan();
  assert.equal(first.items.length,5);
  assert.equal(new Set(first.items.map(x=>x.thai)).size,5);
  for(const score of [0,1,2,3,4,5]){
    store.quizHistory=[{score}];
    const p=r.getReviewPlan();
    assert.equal(p.items.length,5);
    assert.equal(new Set(p.items.map(x=>x.thai)).size,5);
  }
});
test('sentence recommendations are anchored to matching Thai tokens',()=>{
  const store=blankStore(),r=makeReview(store);
  const plan=r.getReviewPlan();
  const linked=r.getLinkedSentences(plan);
  assert.ok(linked.length<=3);
  for(const entry of linked){
    assert.ok(entry.matched.length>0);
    for(const word of entry.matched)assert.ok(entry.sentence.tokens.includes(word.thai));
  }
});
test('2/5 quiz preserves three mistakes, prevents double scoring, and prioritizes them',()=>{
  const store=blankStore(),r=makeReview(store),q=makeQuiz(store,r);
  q.startPersonalQuiz();
  assert.equal(q.peek().questions.length,5);
  const wrong=[];
  for(let i=0;i<5;i++){
    const item=q.peek().questions[i];
    const picked=i<3?item.choices.findIndex(x=>x!==item.answer):item.choices.indexOf(item.answer);
    q.chooseAnswer(picked);
    if(i<3)wrong.push(item.thai);
    q.chooseAnswer(picked); // Must not count twice.
    assert.equal(store.wordStats[item.thai].attempts,1);
    q.nextQuestion();
  }
  assert.equal(store.quizHistory[0].score,2);
  assert.equal(store.quizHistory[0].answers.length,5);
  const next=r.getReviewPlan();
  assert.equal(next.score,2);
  assert.equal(next.weakCount,3);
  for(const thai of wrong)assert.ok(next.items.some(w=>w.thai===thai));
  q.startPersonalQuiz();
  assert.equal(new Set(q.peek().questions.map(x=>x.thai)).size,5);
});
test('legacy storage key remains unchanged',()=>{
  assert.ok(script.includes("const STORAGE='thaifun-first-alpha-v1';"));
  assert.ok(script.includes('wordStats:{}'));
});
test('advanced features are wired to user actions',()=>{
  for(const marker of ['id="personalReviewArea"','id="coachOutput"','id="wordProgressList"','id="exportLearningData"','function getLinkedSentences(','async function askCoach()','function exportLearningData()','function renderWordProgress()','t.id===\'askAICoach\'','API_COACH=']){
    assert.ok(html.includes(marker),'Missing '+marker);
  }
});
,
    'let quiz=null;\n'+body+'\nreturn {startQuiz,startPersonalQuiz,chooseAnswer,nextQuestion,peek:()=>quiz};'
  )(DATA,store,shuffle,normalized,()=>true,()=>{},()=>{},()=>{},()=>{},review.getReviewPlan,()=>null);
}
test('HTML JavaScript syntax',()=>assert.doesNotThrow(()=>new Function(script)));
test('preserves 50 unique words and 15 sentences with dictionary tokens',()=>{
  assert.equal(DATA.words.length,50);
  assert.equal(DATA.sentences.length,15);
  const known=new Set(DATA.words.map(x=>x.thai));
  assert.equal(known.size,50);
  for(const word of DATA.words)assert.ok(word.thai&&word.zh&&word.en&&word.roman);
  for(const sentence of DATA.sentences){
    assert.ok(sentence.thai&&sentence.zh&&Array.isArray(sentence.tokens));
    for(const token of sentence.tokens){
      assert.ok(known.has(token),'Unknown sentence token: '+token);
      assert.ok(sentence.thai.includes(token),'Missing written token '+token);
    }
  }
});
test('quiz answer choices are unique and include the verified glossary answer once',()=>{
  for(const word of DATA.words){
    const all=DATA.words.filter(x=>x.thai!==word.thai&&x.zh!==word.zh&&normalized(x.zh)!==normalized(word.zh));
    const alternatives=all.slice(0,2);
    const choices=[word.zh,...alternatives.map(x=>x.zh)];
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(normalized)).size,3);
  }
});
test('empty user receives five unique words, three scored situations',()=>{
  const store=blankStore();
  const r=makeReview(store);
  const first=r.getReviewPlan();
  assert.equal(first.items.length,5);
  assert.equal(new Set(first.items.map(x=>x.thai)).size,5);
  for(const score of [0,1,2,3,4,5]){
    store.quizHistory=[{score}];
    const p=r.getReviewPlan();
    assert.equal(p.items.length,5);
    assert.equal(new Set(p.items.map(x=>x.thai)).size,5);
  }
});
test('sentence recommendations are anchored to matching Thai tokens',()=>{
  const store=blankStore(),r=makeReview(store);
  const plan=r.getReviewPlan();
  const linked=r.getLinkedSentences(plan);
  assert.ok(linked.length<=3);
  for(const entry of linked){
    assert.ok(entry.matched.length>0);
    for(const word of entry.matched)assert.ok(entry.sentence.tokens.includes(word.thai));
  }
});
test('2/5 quiz preserves three mistakes, prevents double scoring, and prioritizes them',()=>{
  const store=blankStore(),r=makeReview(store),q=makeQuiz(store,r);
  q.startPersonalQuiz();
  assert.equal(q.peek().questions.length,5);
  const wrong=[];
  for(let i=0;i<5;i++){
    const item=q.peek().questions[i];
    const picked=i<3?item.choices.findIndex(x=>x!==item.answer):item.choices.indexOf(item.answer);
    q.chooseAnswer(picked);
    if(i<3)wrong.push(item.thai);
    q.chooseAnswer(picked); // Must not count twice.
    assert.equal(store.wordStats[item.thai].attempts,1);
    q.nextQuestion();
  }
  assert.equal(store.quizHistory[0].score,2);
  assert.equal(store.quizHistory[0].answers.length,5);
  const next=r.getReviewPlan();
  assert.equal(next.score,2);
  assert.equal(next.weakCount,3);
  for(const thai of wrong)assert.ok(next.items.some(w=>w.thai===thai));
  q.startPersonalQuiz();
  assert.equal(new Set(q.peek().questions.map(x=>x.thai)).size,5);
});
test('legacy storage key remains unchanged',()=>{
  assert.ok(script.includes("const STORAGE='thaifun-first-alpha-v1';"));
  assert.ok(script.includes('wordStats:{}'));
});
test('advanced features are wired to user actions',()=>{
  for(const marker of ['id="personalReviewArea"','id="coachOutput"','id="wordProgressList"','id="exportLearningData"','function getLinkedSentences(','async function askCoach()','function exportLearningData()','function renderWordProgress()','t.id===\'askAICoach\'','API_COACH=']){
    assert.ok(html.includes(marker),'Missing '+marker);
  }
});
,
    'let quiz=null;\n'+body+'\nreturn {startQuiz,startPersonalQuiz,chooseAnswer,nextQuestion,peek:()=>quiz};'
  )(DATA,store,shuffle,normalized,()=>true,()=>{},()=>{},()=>{},()=>{},review.getReviewPlan);
}
test('HTML JavaScript syntax',()=>assert.doesNotThrow(()=>new Function(script)));
test('preserves 50 unique words and 15 sentences with dictionary tokens',()=>{
  assert.equal(DATA.words.length,50);
  assert.equal(DATA.sentences.length,15);
  const known=new Set(DATA.words.map(x=>x.thai));
  assert.equal(known.size,50);
  for(const word of DATA.words)assert.ok(word.thai&&word.zh&&word.en&&word.roman);
  for(const sentence of DATA.sentences){
    assert.ok(sentence.thai&&sentence.zh&&Array.isArray(sentence.tokens));
    for(const token of sentence.tokens){
      assert.ok(known.has(token),'Unknown sentence token: '+token);
      assert.ok(sentence.thai.includes(token),'Missing written token '+token);
    }
  }
});
test('quiz answer choices are unique and include the verified glossary answer once',()=>{
  for(const word of DATA.words){
    const all=DATA.words.filter(x=>x.thai!==word.thai&&x.zh!==word.zh&&normalized(x.zh)!==normalized(word.zh));
    const alternatives=all.slice(0,2);
    const choices=[word.zh,...alternatives.map(x=>x.zh)];
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(normalized)).size,3);
  }
});
test('empty user receives five unique words, three scored situations',()=>{
  const store=blankStore();
  const r=makeReview(store);
  const first=r.getReviewPlan();
  assert.equal(first.items.length,5);
  assert.equal(new Set(first.items.map(x=>x.thai)).size,5);
  for(const score of [0,1,2,3,4,5]){
    store.quizHistory=[{score}];
    const p=r.getReviewPlan();
    assert.equal(p.items.length,5);
    assert.equal(new Set(p.items.map(x=>x.thai)).size,5);
  }
});
test('sentence recommendations are anchored to matching Thai tokens',()=>{
  const store=blankStore(),r=makeReview(store);
  const plan=r.getReviewPlan();
  const linked=r.getLinkedSentences(plan);
  assert.ok(linked.length<=3);
  for(const entry of linked){
    assert.ok(entry.matched.length>0);
    for(const word of entry.matched)assert.ok(entry.sentence.tokens.includes(word.thai));
  }
});
test('2/5 quiz preserves three mistakes, prevents double scoring, and prioritizes them',()=>{
  const store=blankStore(),r=makeReview(store),q=makeQuiz(store,r);
  q.startPersonalQuiz();
  assert.equal(q.peek().questions.length,5);
  const wrong=[];
  for(let i=0;i<5;i++){
    const item=q.peek().questions[i];
    const picked=i<3?item.choices.findIndex(x=>x!==item.answer):item.choices.indexOf(item.answer);
    q.chooseAnswer(picked);
    if(i<3)wrong.push(item.thai);
    q.chooseAnswer(picked); // Must not count twice.
    assert.equal(store.wordStats[item.thai].attempts,1);
    q.nextQuestion();
  }
  assert.equal(store.quizHistory[0].score,2);
  assert.equal(store.quizHistory[0].answers.length,5);
  const next=r.getReviewPlan();
  assert.equal(next.score,2);
  assert.equal(next.weakCount,3);
  for(const thai of wrong)assert.ok(next.items.some(w=>w.thai===thai));
  q.startPersonalQuiz();
  assert.equal(new Set(q.peek().questions.map(x=>x.thai)).size,5);
});
test('legacy storage key remains unchanged',()=>{
  assert.ok(script.includes("const STORAGE='thaifun-first-alpha-v1';"));
  assert.ok(script.includes('wordStats:{}'));
});
test('advanced features are wired to user actions',()=>{
  for(const marker of ['id="personalReviewArea"','id="coachOutput"','id="wordProgressList"','id="exportLearningData"','function getLinkedSentences(','async function askCoach()','function exportLearningData()','function renderWordProgress()','t.id===\'askAICoach\'','API_COACH=']){
    assert.ok(html.includes(marker),'Missing '+marker);
  }
});
,
    'let quiz=null;\n'+body+'\nreturn {startQuiz,startPersonalQuiz,chooseAnswer,nextQuestion,peek:()=>quiz};'
  )(DATA,store,shuffle,normalized,()=>true,()=>{},()=>{},()=>{},()=>{},review.getReviewPlan,()=>null);
}
test('HTML JavaScript syntax',()=>assert.doesNotThrow(()=>new Function(script)));
test('preserves 50 unique words and 15 sentences with dictionary tokens',()=>{
  assert.equal(DATA.words.length,50);
  assert.equal(DATA.sentences.length,15);
  const known=new Set(DATA.words.map(x=>x.thai));
  assert.equal(known.size,50);
  for(const word of DATA.words)assert.ok(word.thai&&word.zh&&word.en&&word.roman);
  for(const sentence of DATA.sentences){
    assert.ok(sentence.thai&&sentence.zh&&Array.isArray(sentence.tokens));
    for(const token of sentence.tokens){
      assert.ok(known.has(token),'Unknown sentence token: '+token);
      assert.ok(sentence.thai.includes(token),'Missing written token '+token);
    }
  }
});
test('quiz answer choices are unique and include the verified glossary answer once',()=>{
  for(const word of DATA.words){
    const all=DATA.words.filter(x=>x.thai!==word.thai&&x.zh!==word.zh&&normalized(x.zh)!==normalized(word.zh));
    const alternatives=all.slice(0,2);
    const choices=[word.zh,...alternatives.map(x=>x.zh)];
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(normalized)).size,3);
  }
});
test('empty user receives five unique words, three scored situations',()=>{
  const store=blankStore();
  const r=makeReview(store);
  const first=r.getReviewPlan();
  assert.equal(first.items.length,5);
  assert.equal(new Set(first.items.map(x=>x.thai)).size,5);
  for(const score of [0,1,2,3,4,5]){
    store.quizHistory=[{score}];
    const p=r.getReviewPlan();
    assert.equal(p.items.length,5);
    assert.equal(new Set(p.items.map(x=>x.thai)).size,5);
  }
});
test('sentence recommendations are anchored to matching Thai tokens',()=>{
  const store=blankStore(),r=makeReview(store);
  const plan=r.getReviewPlan();
  const linked=r.getLinkedSentences(plan);
  assert.ok(linked.length<=3);
  for(const entry of linked){
    assert.ok(entry.matched.length>0);
    for(const word of entry.matched)assert.ok(entry.sentence.tokens.includes(word.thai));
  }
});
test('2/5 quiz preserves three mistakes, prevents double scoring, and prioritizes them',()=>{
  const store=blankStore(),r=makeReview(store),q=makeQuiz(store,r);
  q.startPersonalQuiz();
  assert.equal(q.peek().questions.length,5);
  const wrong=[];
  for(let i=0;i<5;i++){
    const item=q.peek().questions[i];
    const picked=i<3?item.choices.findIndex(x=>x!==item.answer):item.choices.indexOf(item.answer);
    q.chooseAnswer(picked);
    if(i<3)wrong.push(item.thai);
    q.chooseAnswer(picked); // Must not count twice.
    assert.equal(store.wordStats[item.thai].attempts,1);
    q.nextQuestion();
  }
  assert.equal(store.quizHistory[0].score,2);
  assert.equal(store.quizHistory[0].answers.length,5);
  const next=r.getReviewPlan();
  assert.equal(next.score,2);
  assert.equal(next.weakCount,3);
  for(const thai of wrong)assert.ok(next.items.some(w=>w.thai===thai));
  q.startPersonalQuiz();
  assert.equal(new Set(q.peek().questions.map(x=>x.thai)).size,5);
});
test('legacy storage key remains unchanged',()=>{
  assert.ok(script.includes("const STORAGE='thaifun-first-alpha-v1';"));
  assert.ok(script.includes('wordStats:{}'));
});
test('advanced features are wired to user actions',()=>{
  for(const marker of ['id="personalReviewArea"','id="coachOutput"','id="wordProgressList"','id="exportLearningData"','function getLinkedSentences(','async function askCoach()','function exportLearningData()','function renderWordProgress()','t.id===\'askAICoach\'','API_COACH=']){
    assert.ok(html.includes(marker),'Missing '+marker);
  }
});
,
    'let quiz=null;\n'+body+'\nreturn {startQuiz,startPersonalQuiz,chooseAnswer,nextQuestion,peek:()=>quiz};'
  )(DATA,store,shuffle,normalized,()=>true,()=>{},()=>{},()=>{},()=>{},review.getReviewPlan);
}
test('HTML JavaScript syntax',()=>assert.doesNotThrow(()=>new Function(script)));
test('preserves 50 unique words and 15 sentences with dictionary tokens',()=>{
  assert.equal(DATA.words.length,50);
  assert.equal(DATA.sentences.length,15);
  const known=new Set(DATA.words.map(x=>x.thai));
  assert.equal(known.size,50);
  for(const word of DATA.words)assert.ok(word.thai&&word.zh&&word.en&&word.roman);
  for(const sentence of DATA.sentences){
    assert.ok(sentence.thai&&sentence.zh&&Array.isArray(sentence.tokens));
    for(const token of sentence.tokens){
      assert.ok(known.has(token),'Unknown sentence token: '+token);
      assert.ok(sentence.thai.includes(token),'Missing written token '+token);
    }
  }
});
test('quiz answer choices are unique and include the verified glossary answer once',()=>{
  for(const word of DATA.words){
    const all=DATA.words.filter(x=>x.thai!==word.thai&&x.zh!==word.zh&&normalized(x.zh)!==normalized(word.zh));
    const alternatives=all.slice(0,2);
    const choices=[word.zh,...alternatives.map(x=>x.zh)];
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(normalized)).size,3);
  }
});
test('empty user receives five unique words, three scored situations',()=>{
  const store=blankStore();
  const r=makeReview(store);
  const first=r.getReviewPlan();
  assert.equal(first.items.length,5);
  assert.equal(new Set(first.items.map(x=>x.thai)).size,5);
  for(const score of [0,1,2,3,4,5]){
    store.quizHistory=[{score}];
    const p=r.getReviewPlan();
    assert.equal(p.items.length,5);
    assert.equal(new Set(p.items.map(x=>x.thai)).size,5);
  }
});
test('sentence recommendations are anchored to matching Thai tokens',()=>{
  const store=blankStore(),r=makeReview(store);
  const plan=r.getReviewPlan();
  const linked=r.getLinkedSentences(plan);
  assert.ok(linked.length<=3);
  for(const entry of linked){
    assert.ok(entry.matched.length>0);
    for(const word of entry.matched)assert.ok(entry.sentence.tokens.includes(word.thai));
  }
});
test('2/5 quiz preserves three mistakes, prevents double scoring, and prioritizes them',()=>{
  const store=blankStore(),r=makeReview(store),q=makeQuiz(store,r);
  q.startPersonalQuiz();
  assert.equal(q.peek().questions.length,5);
  const wrong=[];
  for(let i=0;i<5;i++){
    const item=q.peek().questions[i];
    const picked=i<3?item.choices.findIndex(x=>x!==item.answer):item.choices.indexOf(item.answer);
    q.chooseAnswer(picked);
    if(i<3)wrong.push(item.thai);
    q.chooseAnswer(picked); // Must not count twice.
    assert.equal(store.wordStats[item.thai].attempts,1);
    q.nextQuestion();
  }
  assert.equal(store.quizHistory[0].score,2);
  assert.equal(store.quizHistory[0].answers.length,5);
  const next=r.getReviewPlan();
  assert.equal(next.score,2);
  assert.equal(next.weakCount,3);
  for(const thai of wrong)assert.ok(next.items.some(w=>w.thai===thai));
  q.startPersonalQuiz();
  assert.equal(new Set(q.peek().questions.map(x=>x.thai)).size,5);
});
test('legacy storage key remains unchanged',()=>{
  assert.ok(script.includes("const STORAGE='thaifun-first-alpha-v1';"));
  assert.ok(script.includes('wordStats:{}'));
});
test('advanced features are wired to user actions',()=>{
  for(const marker of ['id="personalReviewArea"','id="coachOutput"','id="wordProgressList"','id="exportLearningData"','function getLinkedSentences(','async function askCoach()','function exportLearningData()','function renderWordProgress()','t.id===\'askAICoach\'','API_COACH=']){
    assert.ok(html.includes(marker),'Missing '+marker);
  }
});
,
    'let quiz=null;\n'+body+'\nreturn {startQuiz,startPersonalQuiz,chooseAnswer,nextQuestion,peek:()=>quiz};'
  )(DATA,store,shuffle,normalized,()=>true,()=>{},()=>{},()=>{},()=>{},review.getReviewPlan,()=>null);
}
test('HTML JavaScript syntax',()=>assert.doesNotThrow(()=>new Function(script)));
test('preserves 50 unique words and 15 sentences with dictionary tokens',()=>{
  assert.equal(DATA.words.length,50);
  assert.equal(DATA.sentences.length,15);
  const known=new Set(DATA.words.map(x=>x.thai));
  assert.equal(known.size,50);
  for(const word of DATA.words)assert.ok(word.thai&&word.zh&&word.en&&word.roman);
  for(const sentence of DATA.sentences){
    assert.ok(sentence.thai&&sentence.zh&&Array.isArray(sentence.tokens));
    for(const token of sentence.tokens){
      assert.ok(known.has(token),'Unknown sentence token: '+token);
      assert.ok(sentence.thai.includes(token),'Missing written token '+token);
    }
  }
});
test('quiz answer choices are unique and include the verified glossary answer once',()=>{
  for(const word of DATA.words){
    const all=DATA.words.filter(x=>x.thai!==word.thai&&x.zh!==word.zh&&normalized(x.zh)!==normalized(word.zh));
    const alternatives=all.slice(0,2);
    const choices=[word.zh,...alternatives.map(x=>x.zh)];
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(normalized)).size,3);
  }
});
test('empty user receives five unique words, three scored situations',()=>{
  const store=blankStore();
  const r=makeReview(store);
  const first=r.getReviewPlan();
  assert.equal(first.items.length,5);
  assert.equal(new Set(first.items.map(x=>x.thai)).size,5);
  for(const score of [0,1,2,3,4,5]){
    store.quizHistory=[{score}];
    const p=r.getReviewPlan();
    assert.equal(p.items.length,5);
    assert.equal(new Set(p.items.map(x=>x.thai)).size,5);
  }
});
test('sentence recommendations are anchored to matching Thai tokens',()=>{
  const store=blankStore(),r=makeReview(store);
  const plan=r.getReviewPlan();
  const linked=r.getLinkedSentences(plan);
  assert.ok(linked.length<=3);
  for(const entry of linked){
    assert.ok(entry.matched.length>0);
    for(const word of entry.matched)assert.ok(entry.sentence.tokens.includes(word.thai));
  }
});
test('2/5 quiz preserves three mistakes, prevents double scoring, and prioritizes them',()=>{
  const store=blankStore(),r=makeReview(store),q=makeQuiz(store,r);
  q.startPersonalQuiz();
  assert.equal(q.peek().questions.length,5);
  const wrong=[];
  for(let i=0;i<5;i++){
    const item=q.peek().questions[i];
    const picked=i<3?item.choices.findIndex(x=>x!==item.answer):item.choices.indexOf(item.answer);
    q.chooseAnswer(picked);
    if(i<3)wrong.push(item.thai);
    q.chooseAnswer(picked); // Must not count twice.
    assert.equal(store.wordStats[item.thai].attempts,1);
    q.nextQuestion();
  }
  assert.equal(store.quizHistory[0].score,2);
  assert.equal(store.quizHistory[0].answers.length,5);
  const next=r.getReviewPlan();
  assert.equal(next.score,2);
  assert.equal(next.weakCount,3);
  for(const thai of wrong)assert.ok(next.items.some(w=>w.thai===thai));
  q.startPersonalQuiz();
  assert.equal(new Set(q.peek().questions.map(x=>x.thai)).size,5);
});
test('legacy storage key remains unchanged',()=>{
  assert.ok(script.includes("const STORAGE='thaifun-first-alpha-v1';"));
  assert.ok(script.includes('wordStats:{}'));
});
test('advanced features are wired to user actions',()=>{
  for(const marker of ['id="personalReviewArea"','id="coachOutput"','id="wordProgressList"','id="exportLearningData"','function getLinkedSentences(','async function askCoach()','function exportLearningData()','function renderWordProgress()','t.id===\'askAICoach\'','API_COACH=']){
    assert.ok(html.includes(marker),'Missing '+marker);
  }
});
,
    'let quiz=null;\n'+body+'\nreturn {startQuiz,startPersonalQuiz,chooseAnswer,nextQuestion,peek:()=>quiz};'
  )(DATA,store,shuffle,normalized,()=>true,()=>{},()=>{},()=>{},()=>{},review.getReviewPlan);
}
test('HTML JavaScript syntax',()=>assert.doesNotThrow(()=>new Function(script)));
test('preserves 50 unique words and 15 sentences with dictionary tokens',()=>{
  assert.equal(DATA.words.length,50);
  assert.equal(DATA.sentences.length,15);
  const known=new Set(DATA.words.map(x=>x.thai));
  assert.equal(known.size,50);
  for(const word of DATA.words)assert.ok(word.thai&&word.zh&&word.en&&word.roman);
  for(const sentence of DATA.sentences){
    assert.ok(sentence.thai&&sentence.zh&&Array.isArray(sentence.tokens));
    for(const token of sentence.tokens){
      assert.ok(known.has(token),'Unknown sentence token: '+token);
      assert.ok(sentence.thai.includes(token),'Missing written token '+token);
    }
  }
});
test('quiz answer choices are unique and include the verified glossary answer once',()=>{
  for(const word of DATA.words){
    const all=DATA.words.filter(x=>x.thai!==word.thai&&x.zh!==word.zh&&normalized(x.zh)!==normalized(word.zh));
    const alternatives=all.slice(0,2);
    const choices=[word.zh,...alternatives.map(x=>x.zh)];
    assert.equal(choices.length,3);
    assert.equal(new Set(choices.map(normalized)).size,3);
  }
});
test('empty user receives five unique words, three scored situations',()=>{
  const store=blankStore();
  const r=makeReview(store);
  const first=r.getReviewPlan();
  assert.equal(first.items.length,5);
  assert.equal(new Set(first.items.map(x=>x.thai)).size,5);
  for(const score of [0,1,2,3,4,5]){
    store.quizHistory=[{score}];
    const p=r.getReviewPlan();
    assert.equal(p.items.length,5);
    assert.equal(new Set(p.items.map(x=>x.thai)).size,5);
  }
});
test('sentence recommendations are anchored to matching Thai tokens',()=>{
  const store=blankStore(),r=makeReview(store);
  const plan=r.getReviewPlan();
  const linked=r.getLinkedSentences(plan);
  assert.ok(linked.length<=3);
  for(const entry of linked){
    assert.ok(entry.matched.length>0);
    for(const word of entry.matched)assert.ok(entry.sentence.tokens.includes(word.thai));
  }
});
test('2/5 quiz preserves three mistakes, prevents double scoring, and prioritizes them',()=>{
  const store=blankStore(),r=makeReview(store),q=makeQuiz(store,r);
  q.startPersonalQuiz();
  assert.equal(q.peek().questions.length,5);
  const wrong=[];
  for(let i=0;i<5;i++){
    const item=q.peek().questions[i];
    const picked=i<3?item.choices.findIndex(x=>x!==item.answer):item.choices.indexOf(item.answer);
    q.chooseAnswer(picked);
    if(i<3)wrong.push(item.thai);
    q.chooseAnswer(picked); // Must not count twice.
    assert.equal(store.wordStats[item.thai].attempts,1);
    q.nextQuestion();
  }
  assert.equal(store.quizHistory[0].score,2);
  assert.equal(store.quizHistory[0].answers.length,5);
  const next=r.getReviewPlan();
  assert.equal(next.score,2);
  assert.equal(next.weakCount,3);
  for(const thai of wrong)assert.ok(next.items.some(w=>w.thai===thai));
  q.startPersonalQuiz();
  assert.equal(new Set(q.peek().questions.map(x=>x.thai)).size,5);
});
test('legacy storage key remains unchanged',()=>{
  assert.ok(script.includes("const STORAGE='thaifun-first-alpha-v1';"));
  assert.ok(script.includes('wordStats:{}'));
});
test('advanced features are wired to user actions',()=>{
  for(const marker of ['id="personalReviewArea"','id="coachOutput"','id="wordProgressList"','id="exportLearningData"','function getLinkedSentences(','async function askCoach()','function exportLearningData()','function renderWordProgress()','t.id===\'askAICoach\'','API_COACH=']){
    assert.ok(html.includes(marker),'Missing '+marker);
  }
});
