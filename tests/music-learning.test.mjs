import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
const worker=readFileSync(new URL('../cloudflare/ai-translate-worker.js',import.meta.url),'utf8');
const data=JSON.parse(script.split('\n').find(x=>x.startsWith('const DATA=')).slice('const DATA='.length,-1));

function createSongHelpers(){
 const b=worker.slice(worker.indexOf('function songTrim('),worker.indexOf('async function songAnalysis('));
 return new Function(b+'return {validateSongRequest,validateSongOutput};')();
}
test('Music page and existing quiz/50-word/15-sentence corpus coexist',()=>{
 assert.doesNotThrow(()=>new Function(script));
 assert.doesNotThrow(()=>new Function(worker.replace('export default','return ')));
 assert.equal(data.words.length,50);
 assert.equal(data.sentences.length,15);
 for(const value of ['id="page-songs"','data-page="songs"','id="songMood"','id="songLevel"','id="songTitle"','id="songArtist"','id="songExcerpt"','id="analyzeSong"','id="songAnalyzeResults"']){
  assert.ok(html.includes(value),'Missing music UI: '+value);
 }
 assert.ok(script.includes("if(target==='songs'){renderSongs()"));
 assert.ok(script.includes('function playQuizClip('));
});
test('Curated official MV metadata is fixed, verified and contains no lyrics',()=>{
 const a=script.slice(script.indexOf('const SONGS=['),script.indexOf('let songBusy=false;'));
 const songs=new Function(a+'return SONGS;')();
 assert.equal(songs.length,4);
 assert.equal(new Set(songs.map(x=>x.id)).size,4);
 for(const song of songs){
  assert.ok(song.title&&song.artist&&song.official.startsWith('https://www.youtube.com/watch?v='));
  assert.ok(['beginner','intermediate'].includes(song.level));
  assert.ok(song.terms.length>=2);
  for(const [th,zh] of song.terms){
   assert.ok(song.title.includes(th),'title-derived term missing: '+th);
   assert.ok(zh);
  }
  assert.equal(song.lyrics,undefined);
 }
});
test('Song route checks request size and Thai words provenance',()=>{
 const x=createSongHelpers();
 assert.deepEqual(x.validateSongRequest({title:'ฝนตกไหม',artist:'Three Man Down',excerpt:''}),{title:'ฝนตกไหม',artist:'Three Man Down',excerpt:''});
 assert.throws(()=>x.validateSongRequest({title:'',artist:'',excerpt:'ฝน'}));
 assert.throws(()=>x.validateSongRequest({title:'A',excerpt:''}));
 assert.throws(()=>x.validateSongRequest({title:'ฝนตกไหม',excerpt:'ภาษาไทย'.repeat(70)}));
 const input={title:'ฝนตกไหม',artist:'Three Man Down',excerpt:''};
 const valid={title_zh:'下雨嗎',theme_zh:'僅依歌名推測是雨天的提問',mood_zh:'溫柔',grammar_zh:'ไหม：疑問助詞',learning_tip:'練習問句',words:[{thai:'ฝน',zh:'雨',en:'rain',note:'名詞'}]};
 assert.equal(x.validateSongOutput(JSON.stringify(valid),input).words[0].thai,'ฝน');
 assert.equal(x.validateSongOutput(JSON.stringify({...valid,words:[{thai:'ไม่มี',zh:'沒有',en:'not have',note:'詞義'}]}),input),null);
 assert.equal(x.validateSongOutput(JSON.stringify({...valid,words:Array(9).fill(valid.words[0])}),input),null);
});
test('Song analysis is explicitly scoped to user-supplied short excerpt or title',()=>{
 const song=worker.slice(worker.indexOf('const SONG_SYSTEM='),worker.indexOf('export default'));
 assert.ok(song.includes('不能假裝已讀過整首歌'));
 assert.ok(song.includes('不能搜尋、補寫、續寫或重製'));
 assert.ok(song.includes('source.includes(w.thai)'));
 assert.ok(song.includes('160'));
 assert.ok(worker.includes("path==='/api/song'"));
 assert.ok(script.includes("API_LEARN.replace('/api/learn','/api/song')"));
 assert.ok(script.includes("title+excerpt).includes(x.thai)"));
 assert.ok(script.includes('先前成功的結果已保留'));
});
test('Thai song analysis never inserts AI result as HTML without escaping',()=>{
 const renderer=script.slice(script.indexOf('function renderSongLearning('),script.indexOf('async function analyzeSong('));
 for(const key of ['result.title_zh','result.theme_zh','result.mood_zh','result.grammar_zh','result.learning_tip','w.thai','w.note']){
  assert.ok(renderer.includes('esc('+key+')'),'Missing escaping '+key);
 }
});
