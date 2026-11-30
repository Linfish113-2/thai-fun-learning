// Thai Fun 2.0 — bounded learning coach with model-selected tool and rule-based fallback.
const ORIGIN='https://linfish113-2.github.io';
const ALLOWED_TOOLS=['find_weak_words','find_example_sentences','build_study_plan'];
const MODEL='@cf/google/gemma-4-26b-a4b-it';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
function response(value,status=200,origin=null){
  const h={...headers};
  if(origin===ORIGIN){h['Access-Control-Allow-Origin']=ORIGIN;h['Vary']='Origin'}
  return new Response(JSON.stringify(value),{status,headers:h});
}
function clean(text,max=80){return typeof text==='string'?text.trim().slice(0,max):''}
function validate(payload){
  if(!payload||typeof payload!=='object'||Array.isArray(payload))throw Error('無效資料');
  const score=payload.score===null?null:Number(payload.score);
  if(score!==null&&(!Number.isInteger(score)||score<0||score>5))throw Error('測驗分數格式錯誤');
  if(!Array.isArray(payload.words)||payload.words.length>5||payload.words.length===0)throw Error('單字數量無效');
  if(!Array.isArray(payload.sentences)||payload.sentences.length>3)throw Error('句子數量無效');
  const words=payload.words.map(w=>{
    const t=clean(w?.thai,35), z=clean(w?.zh,65);
    if(!t||!z||!/[\u0e00-\u0e7f]/.test(t))throw Error('詞彙欄位錯誤');
    const attempts=Math.min(1000,Math.max(0,Number(w?.attempts)||0));
    const incorrect=Math.min(attempts,Math.max(0,Number(w?.incorrect)||0));
    return {thai:t,zh:z,attempts,incorrect};
  });
  const sentences=payload.sentences.map(s=>{
    const thai=clean(s?.thai,90),zh=clean(s?.zh,90);
    if(!thai||!zh||!/[\u0e00-\u0e7f]/.test(thai))throw Error('例句格式錯誤');
    return {thai,zh};
  });
  return {score,words,sentences};
}
function tools(data){
  return {
    find_weak_words(){return {weak:data.words.filter(x=>x.incorrect>0).sort((a,b)=>b.incorrect-a.incorrect).slice(0,5),score:data.score}},
    find_example_sentences(){return {sentences:data.sentences,source:'固定詞庫，仍待語言品質核對'}},
    build_study_plan(){return {score:data.score,priority:data.score===null?'先完成測驗':data.score<=2?'優先複習錯題':data.score<=4?'舊詞與新詞混合練習':'先挑戰未學習單字',words:data.words.map(x=>x.thai)}}
  };
}
function choiceFromAI(answer){
  const str=typeof answer==='string'?answer:'';
  const found=str.match(/\{[^{}]{1,600}\}/);
  if(!found)return null;
  try{const x=JSON.parse(found[0]);return ALLOWED_TOOLS.includes(x.tool)?x.tool:null}catch{return null}
}
async function runAI(env,messages,maxTokens=220){
  const result=await env.AI.run(MODEL,{messages,max_completion_tokens:maxTokens,temperature:0.2,chat_template_kwargs:{enable_thinking:false}});
  const output=typeof result?.response==='string'?result.response:
    typeof result?.choices?.[0]?.message?.content==='string'?result.choices[0].message.content:'';
  return clean(output,1800);
}

function validateQuiz(payload){
  if(!payload||typeof payload!=='object'||!Array.isArray(payload.candidates)||payload.candidates.length<5||payload.candidates.length>20)throw Error('候選單字數量不正確');
  const score=payload.score===null?null:Number(payload.score);
  if(score!==null&&(!Number.isInteger(score)||score<0||score>5))throw Error('測驗分數不正確');
  const seen=new Set();
  const candidates=payload.candidates.map(c=>{
    const thai=clean(c?.thai,40),zh=clean(c?.zh,90);
    if(!/^[\u0e00-\u0e7f ]{1,40}$/.test(thai)||!zh||seen.has(thai))throw Error('候選單字格式或重複');
    seen.add(thai);
    return {thai,zh,incorrect:Math.min(1000,Math.max(0,Number(c?.incorrect)||0)),attempts:Math.min(1000,Math.max(0,Number(c?.attempts)||0))};
  });
  return {score,candidates};
}
function selectedFromAI(text,candidates){
  const raw=typeof text==='string'?text:'';
  const match=raw.match(/\{[\s\S]{1,1200}\}/);
  if(!match)return null;
  try{
    const parsed=JSON.parse(match[0]);
    const selected=parsed?.selected;
    const allowed=new Set(candidates.map(x=>x.thai));
    if(!Array.isArray(selected)||selected.length!==5||new Set(selected).size!==5||!selected.every(x=>typeof x==='string'&&allowed.has(x)))return null;
    return selected;
  }catch{return null}
}
async function generateAIQuiz(env,input,origin){
  const prompt='你是初學泰文的複習題規劃者。從傳入 candidates 清單中選擇恰好五個不同的 Thai 單字，必須從候選 thai 欄位逐字複製，不得改字、不得自己造新字。優先考慮 incorrect 次數高且 attempts 已學習的詞彙，再混合 attempts=0 的新詞。輸出唯一 JSON 物件，例如 {"selected":["ฉัน","วันนี้","มี","อยู่","น้ำ"]}，不得回傳其他說明或答案。';
  let raw='';
  try{raw=await runAI(env,[{role:'system',content:prompt},{role:'user',content:JSON.stringify(input)}],320)}
  catch(e){return response({error:'AI 選題暫時不可用，請使用規則式出題。',fallback:true},503,origin)}
  const selected=selectedFromAI(raw,input.candidates);
  if(!selected)return response({error:'AI 選題未通過固定詞庫驗證，請使用規則式出題。',fallback:true},503,origin);
  return response({selected,source:'model-selected Thai words from provided dictionary candidates only',disclaimer:'正確答案與三個中文選項均由前端已收錄的固定詞庫生成，AI 沒有產生標準答案。'},200,origin);
}

export default {
  async fetch(request,env){
    const origin=request.headers.get('Origin');
    const url=new URL(request.url);
    if(request.method==='OPTIONS'){
      if(origin!==ORIGIN)return new Response(null,{status:403});
      return new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Access-Control-Max-Age':'600','Vary':'Origin'}});
    }
    if(request.method==='GET'&&url.pathname==='/health')return response({service:'Thai Fun 2.0 AI Coach',version:'1.0',model:MODEL,mode:'model-selected tool',rateLimitConfigured:!!env.COACH_LIMITER&&!!env.COACH_GLOBAL});
    if(request.method==='GET'&&url.pathname==='/self-check'){
      const sample={score:2,words:[{thai:'อยาก',zh:'想要',attempts:2,incorrect:2}],sentences:[{thai:'ฉันอยากนอน',zh:'我想睡覺'}]};
      const toolset=tools(sample);
      return response({ok:toolset.find_weak_words().weak.length===1&&toolset.find_example_sentences().sentences.length===1,availableTools:ALLOWED_TOOLS});
    }
    if(url.pathname!=='/api/coach'&&url.pathname!=='/api/quiz')return response({error:'Not found'},404,origin);
    if(request.method!=='POST')return response({error:'Method not allowed'},405,origin);
    if(origin!==ORIGIN)return response({error:'Origin not allowed'},403,origin);
    if(Number(request.headers.get('content-length')||0)>5000)return response({error:'Payload too large'},413,origin);
    const ip=(request.headers.get('CF-Connecting-IP')||'unknown').slice(0,80);
    if(!env.COACH_LIMITER||!env.COACH_GLOBAL)return response({error:'Service rate limit is not configured'},503,origin);
    const [individual,global]=await Promise.all([
      env.COACH_LIMITER.limit({key:ip}),env.COACH_GLOBAL.limit({key:'all'})
    ]);
    if(!individual.success||!global.success)return response({error:'請求太頻繁，請稍後重試。'},429,origin);
    let input;
    try{
      const raw=await request.text();
      if(raw.length>5000)return response({error:'Payload too large'},413,origin);
      const payload=JSON.parse(raw);
      input=url.pathname==='/api/quiz'?validateQuiz(payload):validate(payload);
    }catch(e){return response({error:String(e.message||'資料格式錯誤').slice(0,90)},400,origin)}
    if(!env.AI)return response({error:'AI binding unavailable'},503,origin);
    if(url.pathname==='/api/quiz')return generateAIQuiz(env,input,origin);
    const available=tools(input);
    const sys='你是泰文初學者的學習規劃助理。先選擇最適合的一個工具，僅輸出 JSON：{"tool":"find_weak_words"} 或 {"tool":"find_example_sentences"} 或 {"tool":"build_study_plan"}，不得加入其他文字。工具用途：find_weak_words 找出錯誤最多的單字；find_example_sentences 查詞庫例句；build_study_plan 讀取規則式複習方案。必須依使用者分數及弱點選擇。';
    let selected=null;
    try{
      const raw=await runAI(env,[{role:'system',content:sys},{role:'user',content:JSON.stringify(input)}],80);
      selected=choiceFromAI(raw);
    }catch(e){return response({error:'AI 服務暫時無法使用，請改用規則式推薦。',fallback:true},503,origin)}
    if(!selected)return response({error:'模型未提供有效工具決策，請改用規則式推薦。',fallback:true},503,origin);
    const result=available[selected]();
    const prompt='你是友善且謹慎的泰文學習教練。請用繁體中文給出 2 到 3 句不超過 130 字的學習建議，說明下一步練習方式。只能根據提供的已收錄詞彙、中文意思與句子；不能創造新泰文拼字、羅馬拼音、發音或新的正確答案。遇到不確定資訊請標示待核對。不要做無根據的承諾。';
    let advice='';
    try{
      advice=await runAI(env,[{role:'system',content:prompt},{role:'user',content:JSON.stringify({tool:selected,data:result,allWords:input.words,score:input.score})}],210);
    }catch(e){return response({error:'AI 建議暫時無法使用，仍可使用規則式推薦。',fallback:true},503,origin)}
    advice=advice.slice(0,450);
    if(!advice)return response({error:'模型無有效建議',fallback:true},503,origin);
    return response({advice,toolUsed:selected,toolResult:result,steps:['模型選擇 '+selected,'執行白名單內的工具','AI 根據工具輸出生成繁體中文建議'],disclaimer:'AI 學習建議僅供參考，教材與發音需核對；測驗答案固定來自內建詞庫。'},200,origin);
  }
};