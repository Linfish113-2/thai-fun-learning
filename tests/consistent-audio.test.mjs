import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
const line=html.split('\n').find(x=>x.startsWith('const DATA='));
const data=JSON.parse(line.slice(11,-1));
const audioSnippet=script.slice(script.indexOf('function playQuizClip('),script.indexOf('async function copyText('));
const quizView=script.slice(script.indexOf('function renderQuiz(){'),script.indexOf('function renderQuizProgress(){'));

test('all 50 built-in words get stable, unique WAV filenames',()=>{
  assert.equal(data.words.length,50);
  const files=data.words.map((w,i)=>'audio/word-'+String(i+1).padStart(2,'0')+'.wav');
  assert.equal(new Set(files).size,50);
  assert.ok(script.includes("const QUIZ_AUDIO_FILES=Object.fromEntries(DATA.words.map((w,i)"));
  assert.ok(script.includes("'audio/word-'+String(i+1).padStart(2,'0')+'.wav'"));
});
test('quiz prompt and post-answer feedback call exactly the same WAV player',()=>{
  assert.ok(quizView.includes('data-quiz-audio="${esc(q.thai)}" aria-label="播放第'));
  assert.ok(quizView.includes('data-quiz-audio="${esc(q.thai)}" aria-label="重播與題目相同的泰文聲音"'));
  assert.ok(quizView.includes('▶ 重播題目${QUIZ_AUDIO_FILES[q.thai]'));
  assert.ok(!quizView.includes('data-speak="${esc(q.thai)}">▶ 播放泰語'));
});
test('word cards choose the same WAV for known words, TTS only for novel words',()=>{
  const handler=script.slice(script.indexOf("document.addEventListener('click'"),script.indexOf("document.addEventListener('click'")+2000);
  assert.ok(handler.includes('QUIZ_AUDIO_FILES[thai]?playQuizClip(thai,false):tts(thai,false)'));
  assert.ok(handler.includes('QUIZ_AUDIO_FILES[thai]?playQuizClip(thai,true):tts(thai,true)'));
});
test('fallback and replay never overlap audio and browser synthesized voices',()=>{
  assert.ok(audioSnippet.includes("if('speechSynthesis' in window)speechSynthesis.cancel()"));
  assert.ok(audioSnippet.includes('if(currentQuizAudio){currentQuizAudio.pause();currentQuizAudio.currentTime=0;currentQuizAudio=null}'));
  assert.ok(audioSnippet.includes('clip.onerror=fallback'));
  assert.ok(audioSnippet.includes('tts(thai,slow)'));
  assert.ok(script.includes("if(t.dataset.quizAudio){playQuizClip(t.dataset.quizAudio,false);return}"));
});
