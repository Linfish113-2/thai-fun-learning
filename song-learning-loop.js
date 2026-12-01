/* Thai Fun 2.0 - song learning loop.
 * Song-title vocabulary is manually curated and still awaits native-speaker review.
 * AI-generated excerpts are saved as unverified notes and NEVER inserted in quiz answer keys.
 * This script runs after the existing inline main script and reuses its original state.
 */
const SONG_TITLE_EXTRA = {
  'tilly-until': [['เจอ','遇見'],['กัน','一起']],
  'nont-melt': [],
  'three-rain': [],
  'ink-erase': [['ให้','給；讓']]
};
const SONG_REVIEW_SUPPLEMENTS = {
  'tilly-until': [],
  'nont-melt': ['ฉัน','ชอบ','คุย'],
  'three-rain': ['วันนี้','น้ำ'],
  'ink-erase': []
};
const SONG_LAST_ANALYSIS = {title:'',artist:'',excerpt:'',words:[]};
function songSanitizeState(){
  if(!Array.isArray(store.songSavedWords))store.songSavedWords=[];
  store.songSavedWords=store.songSavedWords.filter(x=>x&&typeof x.thai==='string'&&typeof x.zh==='string').slice(0,80);
  if(!store.songWordStats||typeof store.songWordStats!=='object'||Array.isArray(store.songWordStats))store.songWordStats={};
  if(!Array.isArray(store.songStudyHistory))store.songStudyHistory=[];
  if(!Array.isArray(store.songBookmarks))store.songBookmarks=[];
}
songSanitizeState();
function curatedSongQuizWords(songId){
  const song=SONGS.find(s=>s.id===songId);
  if(!song)return [];
  const terms=[...song.terms,...(SONG_TITLE_EXTRA[song.id]||[])],mapped=[],seen=new Set();
  for(const [thai,meaning] of terms){
    if(!song.title.includes(thai)||seen.has(thai))continue;
    seen.add(thai);
    const known=WORDS[thai];
    mapped.push({thai,zh:known?.zh||meaning,en:known?.en||'',roman:known?.roman||'待核對',songSource:'title',status:'teacher_review_pending'});
  }
  for(const thai of SONG_REVIEW_SUPPLEMENTS[song.id]||[]){
    if(seen.has(thai)||!WORDS[thai])continue;
    const known=WORDS[thai];seen.add(thai);
    mapped.push({...known,songSource:'supplement',status:'teacher_review_pending'});
  }
  return mapped.slice(0,8);
}
function allCuratedSongWords(){
  const merged=new Map(DATA.words.map(w=>[w.thai,w]));
  for(const song of SONGS){
    for(const w of curatedSongQuizWords(song.id)){
      if(!merged.has(w.thai))merged.set(w.thai,w);
    }
  }
  return [...merged.values()];
}
function songStats(songId){
  const records=store.quizHistory.filter(q=>q.mode==='song'&&q.songId===songId);
  const recent=records[0];
  const attempts=records.length;
  const total=records.reduce((sum,q)=>sum+Math.max(0,Number(q.score)||0),0);
  return {attempts,lastScore:recent?recent.score:null,accuracy:attempts?Math.round(total/(attempts*5)*100):null};
}
function rankedSongRecommendations(){
  return [...SONGS].sort((a,b)=>{
    const A=songStats(a.id),B=songStats(b.id);
    // Unseen songs first; for previously practiced songs, weaker performance comes next.
    const priority=x=>x.attempts===0?-1:Number(x.lastScore)/5;
    return priority(A)-priority(B)||a.id.localeCompare(b.id);
  });
}
function renderSongLoop(){
  const recommendations=$('songPersonalRecommendations'),saved=$('songSavedWords'),fav=$('songSavedWordsLibrary');
  if(recommendations){
    const ranked=rankedSongRecommendations();
    const studied=SONGS.filter(s=>songStats(s.id).attempts>0).length;
    const songQuizzes=store.quizHistory.filter(q=>q.mode==='song').length;
    const totalWords=new Set(Object.entries(store.songWordStats).filter(([,v])=>Number(v?.attempts)>0).map(([k])=>k.split('|').slice(1).join('|'))).size;
    recommendations.innerHTML='<div class="stats"><div class="stat"><b>'+studied+'/4</b><span>已練習歌曲</span></div>'+
      '<div class="stat"><b>'+songQuizzes+'</b><span>歌曲測驗</span></div>'+
      '<div class="stat"><b>'+totalWords+'</b><span>已練歌曲詞彙</span></div>'+
      '<div class="stat"><b>'+store.songSavedWords.length+'</b><span>AI 詞彙筆記</span></div></div>'+
      '<div class="smallcap">今日推薦歌曲（依本機測驗結果）</div>'+
      ranked.slice(0,2).map(s=>{
        const p=songStats(s.id);
        const reason=p.lastScore===null?'尚未學習，適合從歌名開始':p.lastScore<5?'上次 '+p.lastScore+'/5 分，建議優先複習':'上次全對，可用短句繼續延伸';
        return '<div class="favit" style="margin:8px 0"><div><b lang="th">'+esc(s.title)+'</b><span>'+esc(s.artist)+' · '+esc(reason)+'</span></div>'+
          '<div style="display:flex;gap:7px;flex-wrap:wrap"><button class="mutebutton" data-song-pick="'+esc(s.id)+'">學歌</button>'+
          '<button class="mutebutton" data-song-quiz="'+esc(s.id)+'">五題測驗</button></div></div>';
      }).join('')+
      '<p class="tiny">依本機測驗紀錄推薦：新歌優先；已有測驗的歌曲按最近成績安排。這是規則式推薦，不是 AI 自動閱讀整首歌詞。</p>';
  }
  const notes=store.songSavedWords.slice().reverse().map(w=>'<div class="favit" style="margin:8px 0"><div>'+
    '<b lang="th">'+esc(w.thai)+'</b><span>'+esc(w.zh)+' · '+esc(w.en)+' · '+esc(w.songTitle||'自訂歌曲')+'</span>'+
    '<small style="display:block;color:var(--muted)">AI 分析筆記，未經泰語教師核對；不會直接成為測驗答案</small></div>'+
    '<div style="display:flex;gap:7px;flex-wrap:wrap"><button class="mutebutton" data-speak="'+esc(w.thai)+'">▶ 聽詞</button>'+
    '<button class="mutebutton" data-song-remove="'+esc(w.thai)+'">移除</button></div></div>').join('');
  if(saved)saved.innerHTML=notes||'<p class="muted">尚未收藏 AI 歌曲單字。分析一個歌名或短句後可以一鍵加入。</p>';
  if(fav)fav.innerHTML=notes||'<p class="muted">目前沒有歌曲學習筆記。</p>';
}
function saveSongAnalyzedWord(thai){
  const word=SONG_LAST_ANALYSIS.words.find(w=>w.thai===thai);
  if(!word){showToast('請先完成歌曲 AI 分析，再收藏單字');return false}
  if(store.songSavedWords.some(w=>w.thai===word.thai)){showToast('這個歌曲單字已經收藏');return true}
  if(store.songSavedWords.length>=80){showToast('歌曲筆記已達 80 詞上限，可先移除不常用的詞');return false}
  store.songSavedWords.push({
    thai:word.thai.slice(0,50),zh:word.zh.slice(0,100),en:word.en.slice(0,100),note:(word.note||'').slice(0,180),
    songTitle:SONG_LAST_ANALYSIS.title.slice(0,70),artist:SONG_LAST_ANALYSIS.artist.slice(0,70),
    source:'ai-unverified',when:new Date().toISOString()
  });
  persist();renderSongLoop();showToast('已加入歌曲單字筆記（仍待語言核對）');return true;
}
function removeSongAnalyzedWord(thai){
  store.songSavedWords=store.songSavedWords.filter(w=>w.thai!==thai);
  persist();renderSongLoop();showToast('已從歌曲筆記移除');
}
function noteSongAnalysis(result,title,artist,excerpt){
  SONG_LAST_ANALYSIS.title=title;SONG_LAST_ANALYSIS.artist=artist;SONG_LAST_ANALYSIS.excerpt=excerpt;
  SONG_LAST_ANALYSIS.words=(result.words||[]).filter(w=>w&&typeof w.thai==='string'&&(title+excerpt).includes(w.thai));
  const id=SONGS.find(s=>s.title===title&&(!artist||s.artist.toLowerCase()===artist.toLowerCase()))?.id;
  if(id){
    store.songStudyHistory.unshift({songId:id,date:new Date().toISOString(),kind:excerpt?'excerpt':'title'});
    store.songStudyHistory=store.songStudyHistory.slice(0,100);
  }
  persist();renderSongLoop();
}
function buildSongQuiz(songId){
  const song=SONGS.find(x=>x.id===songId);
  if(!song)return null;
  const terms=curatedSongQuizWords(songId);
  if(terms.length<5)return null;
  const stats=store.songWordStats;
  terms.sort((a,b)=>{
    const key=w=>songId+'|'+w.thai;
    const priority=w=>{
      const s=stats[key(w)]||{};
      return Number(s.incorrect||0)*3-Number(s.correct||0)*0.2-(Number(s.attempts||0)===0?0.5:0);
    };
    return priority(b)-priority(a);
  });
  // Avoid a duplicate Thai word or answer meaning and retain the existing fixed dictionary meanings.
  const selected=[],seenAnswer=new Set();
  for(const w of terms){
    if(selected.some(x=>x.thai===w.thai)||seenAnswer.has(normalized(w.zh)))continue;
    seenAnswer.add(normalized(w.zh));selected.push(w);
    if(selected.length===5)break;
  }
  if(selected.length!==5)return null;
  const options=allCuratedSongWords();
  return {song,questions:shuffle(selected.map(w=>({...quizItem(w,options),songSource:w.songSource})))};
}
function startSongQuiz(songId){
  const built=buildSongQuiz(songId);
  if(!built){showToast('此歌目前沒有足夠可核對的五題教材');return false}
  quiz={questions:built.questions,index:0,finish:false,mode:'song',songId,explanations:[]};
  navigate('quiz');
  showToast('歌曲五題已開始。歌名詞彙待母語者核對；補充題不代表原曲歌詞。');
  return true;
}
function recordSongAnswer(question,correct){
  if(!quiz||quiz.mode!=='song'||!quiz.songId)return;
  const key=quiz.songId+'|'+question.thai;
  const old=store.songWordStats[key]||{};
  const n=k=>Math.max(0,Number(old[k])||0);
  store.songWordStats[key]={attempts:n('attempts')+1,correct:n('correct')+(correct?1:0),incorrect:n('incorrect')+(correct?0:1),
    streak:correct?n('streak')+1:0,lastAt:new Date().toISOString()};
}
function songQuizSummary(){
  if(!quiz||quiz.mode!=='song')return '';
  const song=SONGS.find(s=>s.id===quiz.songId);
  const title=song?.title||'歌曲';
  const titleTerms=quiz.questions.filter(q=>q.songSource==='title').length;
  return '<div class="soft" style="margin:10px 0"><b>🎵 '+esc(title)+' · 歌曲主題五題</b>'+
    '<p class="tiny">其中 '+titleTerms+' 題取自歌名字詞、'+(5-titleTerms)+' 題是主題延伸詞（不代表歌詞）。詞義為人工整理、待泰語教師核對。答案不由 AI 自由生成。</p></div>';
}
function songAnswerNote(q){
  if(!quiz||quiz.mode!=='song')return '';
  return '<div class="tiny" style="margin:7px 0">'+
    (q.songSource==='title'?'這題來自歌名字詞':'這題是主題延伸練習，並非原曲歌詞')+
    ' · 詞義待母語者核對</div>';
}
async function explainSongWrongAnswers(){
  if(!quiz||quiz.mode!=='song'||!quiz.finish)return;
  const root=$('quizExplanationPanel');
  const wrong=quiz.questions.filter(q=>q.pick!==null&&q.choices[q.pick]!==q.answer);
  if(!wrong.length){showToast('這次全部答對！');return}
  root.textContent='正在依歌名詞庫核對錯題並產生 AI 學習提示…';
  const fallback=wrong.map(q=>({thai:q.thai,explanation:'你選了「'+q.choices[q.pick]+'」，固定歌名／延伸詞庫的參考答案是「'+q.answer+'」。',
    tip:'先聽單字音檔或裝置泰語語音，再遮住中文練習回想。'}));
  const timer=new AbortController(),id=setTimeout(()=>timer.abort(),25000);
  let items=fallback,source='song-dictionary-fallback';
  try{
    const response=await fetch(API_LEARN.replace('/api/learn','/api/song-review'),{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({songId:quiz.songId,wrong:wrong.map(q=>({thai:q.thai,picked:q.choices[q.pick]}))}),signal:timer.signal});
    const result=await response.json();
    if(!response.ok||!Array.isArray(result.items)||result.items.length!==wrong.length||
      !result.items.every((x,i)=>x.thai===wrong[i].thai&&typeof x.explanation==='string'&&typeof x.tip==='string'))throw Error('AI 回應未通過詞庫檢查');
    items=result.items;source=result.source||source;
  }catch{showToast('AI 暫時無法使用，改顯示固定歌名詞庫的錯題說明')}
  finally{clearTimeout(id)}
  quiz.explanations=items;
  if(store.quizHistory[0]?.mode==='song'&&store.quizHistory[0]?.songId===quiz.songId){
    store.quizHistory[0].explanations=items;
    persist();
  }
  root.innerHTML='<b>歌曲逐題錯誤分析</b>'+renderWrongExplanationItems(items)+
    '<p class="tiny">'+(source==='ai-generated-unverified'?'AI 僅提供語言學習參考；標準答案來自固定歌名字詞／延伸詞庫。':'AI 無法完成時由固定詞庫提供提示。')+'</p>';
}
function renderSongQuizSavedLabel(record){
  const song=SONGS.find(s=>s.id===record.songId);
  return song?'歌曲測驗 · '+song.artist+'〈'+song.title+'〉':'歌曲測驗';
}
renderSongLoop();
