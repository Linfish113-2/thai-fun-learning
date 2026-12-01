import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const ext=readFileSync(new URL('../song-learning-loop.js',import.meta.url),'utf8');
const worker=readFileSync(new URL('../cloudflare/ai-translate-worker.js',import.meta.url),'utf8');
const inline=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
const data=JSON.parse(inline.split('\n').find(x=>x.startsWith('const DATA=')).slice(11,-1));
const cats=inline.slice(inline.indexOf('const SONGS=['),inline.indexOf('let songBusy=false;'));
const SONGS=new Function(cats+'return SONGS;')();
const WORDS=Object.fromEntries(data.words.map(w=>[w.thai,w]));
const norm=x=>String(x).normalize('NFKC').replace(/[\s.,!?。！？，、]+/g,'').toLowerCase();
const quizItem=(w,all)=>({thai:w.thai,roman:w.roman,answer:w.zh,
  choices:[w.zh,...all.filter(x=>x.thai!==w.thai&&x.zh!==w.zh).slice(0,2).map(x=>x.zh)],pick:null});
function makeHarness(saved={}){
  const store={
    favorites:[],wrong:[],quizHistory:[],wordStats:{},
    songSavedWords:[],songWordStats:{},songStudyHistory:[],songBookmarks:[],...saved
  };
  const factory=new Function('SONGS','DATA','WORDS','store','normalized','shuffle','quizItem','persist','navigate','showToast','$','esc',
    'let quiz=null;\n'+ext.replace(/\nrenderSongLoop\(\);\s*$/,'\n')+
    '\nreturn {curatedSongQuizWords,allCuratedSongWords,buildSongQuiz,startSongQuiz,recordSongAnswer,songStats,rankedSongRecommendations,saveSongAnalyzedWord,removeSongAnalyzedWord,SONG_LAST_ANALYSIS,store,getQuiz:()=>quiz};');
  return factory(SONGS,data,WORDS,store,norm,x=>x,quizItem,()=>true,()=>{},()=>{},()=>null,x=>String(x));
}
test('all scripts parse and preserve original quiz/corpus',()=>{
  assert.doesNotThrow(()=>new Function(inline));
  assert.doesNotThrow(()=>new Function(ext));
  assert.doesNotThrow(()=>new Function(worker.replace('export default','return ')));
  assert.equal(data.words.length,50);
  assert.equal(data.sentences.length,15);
  assert.ok(html.includes("script src=\"./song-learning-loop.js\""));
  assert.ok(inline.includes('function getReviewPlan(source=store)'));
});
test('four curated song quizzes have five unique source-grounded questions',()=>{
  const h=makeHarness();
  for(const song of SONGS){
    const result=h.buildSongQuiz(song.id);
    assert.ok(result,song.id);
    assert.equal(result.questions.length,5);
    assert.equal(new Set(result.questions.map(q=>q.thai)).size,5);
    assert.equal(new Set(result.questions.map(q=>norm(q.answer))).size,5);
    assert.ok(result.questions.every(q=>q.choices.includes(q.answer)));
    for(const q of result.questions){
      if(q.songSource==='title')assert.ok(song.title.includes(q.thai),song.id+': '+q.thai);
      else assert.ok(WORDS[q.thai],song.id+': supplemental term not in 50-word corpus');
    }
  }
});
test('song notes are explicitly unverified and do not enter 50-word quiz data',()=>{
  const h=makeHarness();
  h.SONG_LAST_ANALYSIS.title='ฝนตกไหม';
  h.SONG_LAST_ANALYSIS.artist='Three Man Down';
  h.SONG_LAST_ANALYSIS.words=[{thai:'ฝน',zh:'雨',en:'rain',note:'名詞'}];
  assert.equal(h.saveSongAnalyzedWord('ฝน'),true);
  assert.equal(h.store.songSavedWords.length,1);
  assert.equal(h.store.songSavedWords[0].source,'ai-unverified');
  assert.equal(h.store.wordStats['ฝน'],undefined);
  assert.equal(WORDS['ฝน'],undefined);
  assert.equal(h.saveSongAnalyzedWord('ฝน'),true);
  assert.equal(h.store.songSavedWords.length,1);
  assert.equal(h.saveSongAnalyzedWord('ไม่มี'),false);
  assert.equal(h.store.songSavedWords.length,1);
  h.removeSongAnalyzedWord('ฝน');
  assert.equal(h.store.songSavedWords.length,0);
});
test('song progress and recommendations prioritize unpracticed songs and low scores',()=>{
  const h=makeHarness({quizHistory:[
    {mode:'song',songId:'three-rain',score:2,date:'2026-12-01'},
    {mode:'song',songId:'three-rain',score:4,date:'2026-11-30'},
    {mode:'song',songId:'nont-melt',score:5,date:'2026-12-01'},
    {mode:'random',score:0,date:'2026-12-01'}
  ]});
  const rain=h.songStats('three-rain');
  assert.deepEqual(rain,{attempts:2,lastScore:2,accuracy:60});
  const rank=h.rankedSongRecommendations().map(x=>x.id);
  assert.ok(rank.indexOf('three-rain')<rank.indexOf('nont-melt'));
  assert.ok(rank.indexOf('tilly-until')<rank.indexOf('nont-melt'));
});
test('song word stats are separate from ordinary 50-word stats',()=>{
  const h=makeHarness();
  assert.equal(h.startSongQuiz('three-rain'),true);
  const q=h.getQuiz().questions[0];
  h.recordSongAnswer(q,false);
  assert.equal(h.store.songWordStats['three-rain|'+q.thai].incorrect,1);
  assert.equal(h.store.wordStats[q.thai],undefined);
  assert.equal(h.store.wrong.length,0);
});
test('song review endpoint refuses invented words or a changed correct answer',()=>{
  const body=worker.slice(worker.indexOf('const SONG_REVIEW_REFERENCE='),worker.indexOf('async function songWrongReview('));
  const fn=new Function(body+'return {validateSongWrong,fallbackSongWrong,SONG_REVIEW_REFERENCE};')();
  const input=fn.validateSongWrong({songId:'three-rain',wrong:[{thai:'ฝน',picked:'桌子'}]});
  assert.equal(input.wrong[0].correct,'雨');
  assert.match(fn.fallbackSongWrong(input.wrong)[0].explanation,/雨/);
  assert.throws(()=>fn.validateSongWrong({songId:'three-rain',wrong:[{thai:'不存在',picked:'桌子'}]}));
  assert.throws(()=>fn.validateSongWrong({songId:'three-rain',wrong:[{thai:'ฝน',picked:'雨'}]}));
  assert.throws(()=>fn.validateSongWrong({songId:'nonexistent',wrong:[{thai:'ฝน',picked:'桌子'}]}));
  assert.ok(worker.includes("path==='/api/song-review'"));
});
test('front-end song review safely falls back when AI is unavailable',()=>{
  assert.ok(ext.includes('async function explainSongWrongAnswers()'));
  assert.ok(ext.includes('fixed-song-reference-fallback')||ext.includes('song-dictionary-fallback'));
  assert.ok(ext.includes("wrong:wrong.map(q=>({thai:q.thai,picked:q.choices[q.pick]}))"));
  assert.ok(ext.includes('store.quizHistory[0].explanations=items'));
  assert.ok(inline.includes("if(quiz?.mode==='song')explainSongWrongAnswers()"));
  assert.ok(inline.includes("if(quiz.mode==='song'&&!WORDS[item.thai])"));
});
test('song quiz songs and results are clearly marked as title-derived or supplementary',()=>{
  assert.ok(ext.includes("q.songSource==='title'"));
  assert.ok(ext.includes('主題延伸練習，並非原曲歌詞'));
  assert.ok(ext.includes('未經泰語教師核對'));
  assert.ok(inline.includes("mode==='song'?songQuizSummary()"));
  assert.ok(inline.includes("quiz.mode==='song'?{songId:quiz.songId}"));
});
,'esc',
    'let quiz=null;\n'+ext.replace(/\nrenderSongLoop\(\);\s*$/,'\n')+
    '\nreturn {curatedSongQuizWords,allCuratedSongWords,buildSongQuiz,startSongQuiz,recordSongAnswer,songStats,rankedSongRecommendations,saveSongAnalyzedWord,removeSongAnalyzedWord,SONG_LAST_ANALYSIS,store,getQuiz:()=>quiz};');
  return factory(SONGS,data,WORDS,store,norm,x=>x,quizItem,()=>true,()=>{},()=>{},()=>null);
}
test('all scripts parse and preserve original quiz/corpus',()=>{
  assert.doesNotThrow(()=>new Function(inline));
  assert.doesNotThrow(()=>new Function(ext));
  assert.doesNotThrow(()=>new Function(worker.replace('export default','return ')));
  assert.equal(data.words.length,50);
  assert.equal(data.sentences.length,15);
  assert.ok(html.includes("script src=\"./song-learning-loop.js\""));
  assert.ok(inline.includes('function getReviewPlan(source=store)'));
});
test('four curated song quizzes have five unique source-grounded questions',()=>{
  const h=makeHarness();
  for(const song of SONGS){
    const result=h.buildSongQuiz(song.id);
    assert.ok(result,song.id);
    assert.equal(result.questions.length,5);
    assert.equal(new Set(result.questions.map(q=>q.thai)).size,5);
    assert.equal(new Set(result.questions.map(q=>norm(q.answer))).size,5);
    assert.ok(result.questions.every(q=>q.choices.includes(q.answer)));
    for(const q of result.questions){
      if(q.songSource==='title')assert.ok(song.title.includes(q.thai),song.id+': '+q.thai);
      else assert.ok(WORDS[q.thai],song.id+': supplemental term not in 50-word corpus');
    }
  }
});
test('song notes are explicitly unverified and do not enter 50-word quiz data',()=>{
  const h=makeHarness();
  h.SONG_LAST_ANALYSIS.title='ฝนตกไหม';
  h.SONG_LAST_ANALYSIS.artist='Three Man Down';
  h.SONG_LAST_ANALYSIS.words=[{thai:'ฝน',zh:'雨',en:'rain',note:'名詞'}];
  assert.equal(h.saveSongAnalyzedWord('ฝน'),true);
  assert.equal(h.store.songSavedWords.length,1);
  assert.equal(h.store.songSavedWords[0].source,'ai-unverified');
  assert.equal(h.store.wordStats['ฝน'],undefined);
  assert.equal(WORDS['ฝน'],undefined);
  assert.equal(h.saveSongAnalyzedWord('ฝน'),true);
  assert.equal(h.store.songSavedWords.length,1);
  assert.equal(h.saveSongAnalyzedWord('ไม่มี'),false);
  assert.equal(h.store.songSavedWords.length,1);
  h.removeSongAnalyzedWord('ฝน');
  assert.equal(h.store.songSavedWords.length,0);
});
test('song progress and recommendations prioritize unpracticed songs and low scores',()=>{
  const h=makeHarness({quizHistory:[
    {mode:'song',songId:'three-rain',score:2,date:'2026-12-01'},
    {mode:'song',songId:'three-rain',score:4,date:'2026-11-30'},
    {mode:'song',songId:'nont-melt',score:5,date:'2026-12-01'},
    {mode:'random',score:0,date:'2026-12-01'}
  ]});
  const rain=h.songStats('three-rain');
  assert.deepEqual(rain,{attempts:2,lastScore:2,accuracy:60});
  const rank=h.rankedSongRecommendations().map(x=>x.id);
  assert.ok(rank.indexOf('three-rain')<rank.indexOf('nont-melt'));
  assert.ok(rank.indexOf('tilly-until')<rank.indexOf('nont-melt'));
});
test('song word stats are separate from ordinary 50-word stats',()=>{
  const h=makeHarness();
  assert.equal(h.startSongQuiz('three-rain'),true);
  const q=h.getQuiz().questions[0];
  h.recordSongAnswer(q,false);
  assert.equal(h.store.songWordStats['three-rain|'+q.thai].incorrect,1);
  assert.equal(h.store.wordStats[q.thai],undefined);
  assert.equal(h.store.wrong.length,0);
});
test('song review endpoint refuses invented words or a changed correct answer',()=>{
  const body=worker.slice(worker.indexOf('const SONG_REVIEW_REFERENCE='),worker.indexOf('async function songWrongReview('));
  const fn=new Function(body+'return {validateSongWrong,fallbackSongWrong,SONG_REVIEW_REFERENCE};')();
  const input=fn.validateSongWrong({songId:'three-rain',wrong:[{thai:'ฝน',picked:'桌子'}]});
  assert.equal(input.wrong[0].correct,'雨');
  assert.match(fn.fallbackSongWrong(input.wrong)[0].explanation,/雨/);
  assert.throws(()=>fn.validateSongWrong({songId:'three-rain',wrong:[{thai:'不存在',picked:'桌子'}]}));
  assert.throws(()=>fn.validateSongWrong({songId:'three-rain',wrong:[{thai:'ฝน',picked:'雨'}]}));
  assert.throws(()=>fn.validateSongWrong({songId:'nonexistent',wrong:[{thai:'ฝน',picked:'桌子'}]}));
  assert.ok(worker.includes("path==='/api/song-review'"));
});
test('front-end song review safely falls back when AI is unavailable',()=>{
  assert.ok(ext.includes('async function explainSongWrongAnswers()'));
  assert.ok(ext.includes('fixed-song-reference-fallback')||ext.includes('song-dictionary-fallback'));
  assert.ok(ext.includes("wrong:wrong.map(q=>({thai:q.thai,picked:q.choices[q.pick]}))"));
  assert.ok(ext.includes('store.quizHistory[0].explanations=items'));
  assert.ok(inline.includes("if(quiz?.mode==='song')explainSongWrongAnswers()"));
  assert.ok(inline.includes("if(quiz.mode==='song'&&!WORDS[item.thai])"));
});
test('song quiz songs and results are clearly marked as title-derived or supplementary',()=>{
  assert.ok(ext.includes("q.songSource==='title'"));
  assert.ok(ext.includes('主題延伸練習，並非原曲歌詞'));
  assert.ok(ext.includes('未經泰語教師核對'));
  assert.ok(inline.includes("mode==='song'?songQuizSummary()"));
  assert.ok(inline.includes("quiz.mode==='song'?{songId:quiz.songId}"));
});
