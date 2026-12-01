const ORIGIN='https://linfish113-2.github.io',MODEL='@cf/google/gemma-4-26b-a4b-it',QWEN_MODEL='@cf/qwen/qwen3.8-27b',PROMPT="你是謹慎熟悉繁體中文與泰文的老師，將中文自然翻成泰文或拆解泰文。只輸出 JSON 物件，欄位 thai,zh,en,explanation,words，其中 words 為 {thai,zh,en} 陣列，詞彙必須在完整泰文中。不要生成拼音或聲調。翻譯我想喝水時，泰文應是 ฉันอยากดื่มน้ำ，繁體中文是我想喝水。若 speaker 不指定，不亂添加性別助詞。內容均標為待核對。";
function send(body,status=200,origin=''){const h={'Content-Type':'application/json','Cache-Control':'no-store'};if(origin===ORIGIN)h['Access-Control-Allow-Origin']=ORIGIN;return new Response(JSON.stringify(body),{status,headers:h})}
function check(x){return x&&typeof x.thai==='string'&&/[\u0e00-\u0e7f]/.test(x.thai)&&typeof x.zh==='string'&&/[\u3400-\u9fff]/.test(x.zh)&&typeof x.en==='string'&&typeof x.explanation==='string'&&Array.isArray(x.words)&&x.words.length>0&&x.words.length<=15&&x.words.every(w=>typeof w.thai==='string'&&x.thai.includes(w.thai)&&typeof w.zh==='string'&&typeof w.en==='string')}

// A learning aid for a manually supplied SHORT Thai excerpt or song title.
// Never downloads, reconstructs, or reproduces a complete copyrighted song.
const SONG_SYSTEM='你是謹慎的泰語歌曲學習老師。你只能看到使用者提供的歌曲名稱、歌手和最多 160 字短摘錄。不能假裝已讀過整首歌，也不能搜尋、補寫、續寫或重製任何未提供的歌詞。只輸出有效 JSON 物件，欄位 title_zh, theme_zh, mood_zh, grammar_zh, learning_tip, words。words 是最多 8 個物件，各有 thai, zh, en, note。每一個 words.thai 必須逐字出現在使用者提供的泰文歌名或泰文摘錄內，優先拆解短句中重要泰文，不能創造新詞。不要輸出整首歌詞、長段逐字引用、羅馬拼音或泰語聲調，不要把唱歌旋律當成標準聲調。只提供繁體中文學習解釋。沒有摘錄時，theme_zh 只能談歌名透露的可能意涵，不能自稱知道歌曲全篇內容。若有摘錄，必須說清只是根據提供的片段理解，不代表整首歌曲的意思。請溫和、簡潔、具體，不要加入 Markdown。';
function songTrim(x,n){return typeof x==='string'?x.trim().slice(0,n):''}
function extractJSONObject(x){
 if(typeof x!=='string')return null;
 try{return JSON.parse(x)}catch{}
 const a=x.indexOf('{'),b=x.lastIndexOf('}');
 if(a<0||b<a)return null;
 try{return JSON.parse(x.slice(a,b+1))}catch{return null}
}
function validateSongRequest(x){
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('請求格式錯誤');
 const title=songTrim(x.title,90),artist=songTrim(x.artist,80),excerpt=songTrim(x.excerpt,180);
 if(!title||title.length>70||artist.length>70||excerpt.length>160)throw Error('歌名、歌手或歌詞片段超過限制');
 if(!/[\u0e00-\u0e7f]/.test(title+excerpt))throw Error('請提供泰文歌名或一小段泰文歌詞');
 if(/[\r\n]/.test(title)||/[\r\n]/.test(artist))throw Error('歌名和歌手請勿換行');
 return {title,artist,excerpt};
}
function validateSongOutput(raw,input){
 const x=extractJSONObject(raw);
 if(!x||typeof x!=='object'||!Array.isArray(x.words)||x.words.length>8)return null;
 const fields=['title_zh','theme_zh','mood_zh','grammar_zh','learning_tip'];
 if(!fields.every(k=>typeof x[k]==='string'&&x[k].trim()&&x[k].length<=700))return null;
 const source=input.title+'\n'+input.excerpt;
 const words=x.words.filter(w=>w&&typeof w.thai==='string'&&w.thai.length>0&&w.thai.length<=40&&/[\u0e00-\u0e7f]/.test(w.thai)&&source.includes(w.thai)&&typeof w.zh==='string'&&w.zh.length<=100&&typeof w.en==='string'&&w.en.length<=100&&typeof w.note==='string'&&w.note.length<=200);
 if(words.length!==x.words.length)return null;
 return {title_zh:x.title_zh.slice(0,180),theme_zh:x.theme_zh.slice(0,480),mood_zh:x.mood_zh.slice(0,180),grammar_zh:x.grammar_zh.slice(0,480),learning_tip:x.learning_tip.slice(0,380),
   words:words.map(w=>({thai:w.thai,zh:w.zh,en:w.en,note:w.note}))};
}
async function songAnalysis(x,env,origin){
 let input;
 try{input=validateSongRequest(x)}catch(e){return send({ok:false,error:e.message},400,origin)}
 const sourceContext=input.excerpt?'使用者提供的短篇片段':'只有歌名、沒有歌詞片段';
 let r;
 try{
  r=await env.AI.run(MODEL,{messages:[{role:'system',content:SONG_SYSTEM},{role:'user',content:JSON.stringify({...input,sourceContext})}],temperature:0.15,max_completion_tokens:900,chat_template_kwargs:{enable_thinking:false}});
 }catch{return send({ok:false,error:'歌曲分析 AI 暫時無法使用，請使用推薦歌單或稍後再試。'},503,origin)}
 const text=typeof r?.response==='string'?r.response:r?.choices?.[0]?.message?.content||'';
 const result=validateSongOutput(text,input);
 if(!result)return send({ok:false,error:'歌曲分析未通過單字來源或格式驗證，請縮短片段重試。'},502,origin);
 return send({ok:true,result,mode:input.excerpt?'user-provided-excerpt':'title-only',
   notice:'AI 僅分析提供的歌名或短摘錄，未讀取全曲歌詞；語義、斷詞與發音均待核對。'},200,origin);
}

// Fixed editorial references for song-title quiz questions (NOT from model-written lyrics).
// Any terms from external AI analysis are NOT added to this server-side answer key.
const SONG_REVIEW_REFERENCE={
 'tilly-until':{'ถ้า':'如果','เรา':'我們','อีก':'再次','เจอ':'遇見','กัน':'一起'},
 'nont-melt':{'โต๊ะ':'桌子','ริม':'旁邊、邊緣','ฉัน':'我','ชอบ':'喜歡','คุย':'聊天；交談'},
 'three-rain':{'ฝน':'雨','ตก':'落下、降落','ไหม':'嗎、要不要（問句助詞）','วันนี้':'今天','น้ำ':'水'},
 'ink-erase':{'ลบ':'刪除','ไม่ได้':'不能、沒有辦法','ช่วย':'幫助','ลืม':'忘記','ให้':'給；讓'}
};
function validateSongWrong(x){
 const bank=SONG_REVIEW_REFERENCE[x?.songId];
 if(!bank||!Array.isArray(x?.wrong)||x.wrong.length<1||x.wrong.length>5)throw Error('歌曲或錯題資料無效');
 const seen=new Set();
 return {songId:x.songId,wrong:x.wrong.map(v=>{
  const thai=typeof v?.thai==='string'?v.thai:'',picked=typeof v?.picked==='string'?v.picked.trim():'';
  if(!Object.hasOwn(bank,thai)||seen.has(thai)||!picked||picked.length>90||picked===bank[thai])throw Error('錯題不在固定歌名詞庫中');
  seen.add(thai);
  return {thai,picked,correct:bank[thai]};
 })};
}
function fallbackSongWrong(wrong){
 return wrong.map(w=>({thai:w.thai,explanation:'這題選了「'+w.picked+'」，固定歌名／主題補充詞庫的參考答案是「'+w.correct+'」。',
  tip:'建議先聽泰語發音，再遮住中文重新回想。',source:'fixed-song-reference'}));
}
async function songWrongReview(x,env,origin){
 let input;try{input=validateSongWrong(x)}catch(e){return send({ok:false,error:e.message},400,origin)}
 const system='你是謹慎的繁體中文泰文學習助教。給定 songId 和固定教材的錯題列表，解釋每個人類整理的泰文字詞意思差異，這不是整首歌詞內容。只能輸出有效 JSON：{"items":[{"thai":"原單字","explanation":"繁中解釋","tip":"繁中練習建議"}]}。每道錯題一筆、按原順序。必須保留 thai 原字、不改 correct 標準答案。不要編造歌詞、翻譯未提供的歌曲段落、羅馬拼音或聲調。每題 explanation 60 個中文字以內、tip 45 個中文字以內。歌名字詞及標準答案都還未經母語者完整核對。';
 let chosen=null;
 try{
  const r=await env.AI.run(MODEL,{messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(input)}],
    temperature:0.15,max_completion_tokens:730,chat_template_kwargs:{enable_thinking:false}});
  const raw=typeof r?.response==='string'?r.response:r?.choices?.[0]?.message?.content||'';
  const parsed=extractJSONObject(raw);
  if(Array.isArray(parsed?.items)&&parsed.items.length===input.wrong.length&&parsed.items.every((w,i)=>
    w?.thai===input.wrong[i].thai&&typeof w.explanation==='string'&&w.explanation.trim()&&w.explanation.length<=180&&
    typeof w.tip==='string'&&w.tip.trim()&&w.tip.length<=140)){
    chosen=parsed.items.map(w=>({thai:w.thai,explanation:w.explanation,tip:w.tip}));
  }
 }catch{}
 return send({ok:true,items:chosen||fallbackSongWrong(input.wrong),source:chosen?'ai-generated-unverified':'fixed-song-reference-fallback',
  notice:'本功能僅比較固定歌名詞庫與已選的中文選項，不代表已核對整首歌詞。'},200,origin);
}
export default{async fetch(request,env){
 const origin=request.headers.get('Origin'),path=new URL(request.url).pathname;
 if(request.method==='OPTIONS')return origin===ORIGIN?new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type'}}):new Response(null,{status:403});
 if(request.method==='GET'&&path==='/health')return send({ok:true,models:{default:MODEL,optional:QWEN_MODEL},limiter:!!env.TRANSLATE_LIMITER&&!!env.TRANSLATE_GLOBAL});
 if(path!=='/api/learn'&&path!=='/api/song'&&path!=='/api/song-review')return send({error:'Not found'},404,origin);
 if(request.method!=='POST'||origin!==ORIGIN)return send({ok:false,error:'Request denied'},403,origin);
 if(!env.AI||!env.TRANSLATE_LIMITER||!env.TRANSLATE_GLOBAL)return send({ok:false,error:'Service not ready'},503,origin);
 if(Number(request.headers.get('content-length')||0)>3000)return send({ok:false,error:'Too long'},413,origin);
 const [p,g]=await Promise.all([env.TRANSLATE_LIMITER.limit({key:(request.headers.get('CF-Connecting-IP')||'unknown').slice(0,80)}),env.TRANSLATE_GLOBAL.limit({key:'all'})]);
 if(!p.success||!g.success)return send({ok:false,error:'AI 使用太頻繁，請稍後重試'},429,origin);
 let x;try{const raw=await request.text();if(raw.length>3000)throw Error();x=JSON.parse(raw)}catch{return send({ok:false,error:'Invalid JSON'},400,origin)}
 if(path==='/api/song')return songAnalysis(x,env,origin);
 if(path==='/api/song-review')return songWrongReview(x,env,origin);
 const text=x?.text;
 if(typeof text!=='string'||!text.trim()||text.length>200||!['translate','sentence','word'].includes(x.mode)||!['beginner','intermediate','advanced'].includes(x.level)||!['casual','polite'].includes(x.style)||!['male','female','unspecified'].includes(x.speaker))return send({ok:false,error:'Invalid input'},400,origin);
 const selectedModel=x.model==='qwen'?QWEN_MODEL:MODEL;
 if(x.model!==undefined&&!['gemma','qwen'].includes(x.model))return send({ok:false,error:'Invalid model'},400,origin);
 let parsed;try{
  const params={messages:[{role:'system',content:PROMPT},{role:'user',content:JSON.stringify({text,mode:x.mode,level:x.level,style:x.style,speaker:x.speaker})}],temperature:0.1,chat_template_kwargs:{enable_thinking:false}};
  if(selectedModel===QWEN_MODEL)params.max_tokens=1000;else params.max_completion_tokens=850;
  const res=await env.AI.run(selectedModel,params);
  const str=typeof res.response==='string'?res.response:res.choices?.[0]?.message?.content||'';
  try{parsed=JSON.parse(str)}catch{const m=str.match(/\{[\s\S]*\}/);if(m)parsed=JSON.parse(m[0])}
 }catch{return send({ok:false,error:'AI 暫時無法回應，請使用內建教材'},503,origin)}
 if(!check(parsed))return send({ok:false,error:'AI 回應未通過驗證，請使用內建教材'},502,origin);
 if(selectedModel===QWEN_MODEL){
  // The experimental Qwen output must agree with the stable model. Disagreement is not an "alternative correct answer".
  try{
    const checkModel=await env.AI.run(MODEL,{messages:[{role:'system',content:PROMPT},{role:'user',content:JSON.stringify({text,mode:x.mode,level:x.level,style:x.style,speaker:x.speaker})}],temperature:0.1,max_completion_tokens:850,chat_template_kwargs:{enable_thinking:false}});
    const text2=typeof checkModel.response==='string'?checkModel.response:checkModel.choices?.[0]?.message?.content||'';
    let ref;
    try{ref=JSON.parse(text2)}catch{const m=text2.match(/\{[\s\S]*\}/);if(m)ref=JSON.parse(m[0])}
    if(!check(ref)||ref.thai.replace(/\s+/g,'')!==parsed.thai.replace(/\s+/g,'')){
      return send({ok:false,error:'Qwen 與 Gemma 翻譯不一致，為避免教錯已阻擋。請改用 Gemma 4 或內建教材。',modelComparison:'mismatch'},422,origin);
    }
  }catch{return send({ok:false,error:'Qwen 的交叉檢查暫時無法完成，請改用 Gemma 4。'},503,origin)}
 }
 return send({ok:true,result:{thai:parsed.thai.slice(0,230),zh:parsed.zh.slice(0,250),en:parsed.en.slice(0,300),explanation:parsed.explanation.slice(0,500),words:parsed.words.slice(0,15).map(w=>({thai:w.thai.slice(0,55),zh:w.zh.slice(0,90),en:w.en.slice(0,100)}))},source:'AI translation requires language verification',model:selectedModel},200,origin);
}};