// Thai Fun 2.0 — bounded learning coach with model-selected tool and rule-based fallback.
const ORIGIN='https://linfish113-2.github.io';
const ALLOWED_TOOLS=['find_weak_words','find_example_sentences','build_study_plan'];
const MODEL='@cf/google/gemma-4-26b-a4b-it';
const CANONICAL={"ฉัน":{"zh":"我","en":"I","roman":"chǎn"},"วันนี้":{"zh":"今天","en":"today","roman":"wan-níi"},"มี":{"zh":"有","en":"there is / have","roman":"mii"},"อยู่":{"zh":"在、位於","en":"be located","roman":"yùu"},"นี้":{"zh":"這個","en":"this","roman":"níi"},"น้ำ":{"zh":"水","en":"water","roman":"náam"},"บ้าน":{"zh":"家；房子","en":"home; house","roman":"bâan"},"พรุ่งนี้":{"zh":"明天","en":"tomorrow","roman":"prûng-níi"},"อยาก":{"zh":"想要","en":"want to","roman":"yàak"},"นอน":{"zh":"睡覺","en":"sleep","roman":"nɔɔn"},"ชอบ":{"zh":"喜歡","en":"like","roman":"chɔ̂ɔp"},"ไป":{"zh":"去","en":"go","roman":"bpai"},"เที่ยว":{"zh":"出遊、遊玩","en":"go out / travel","roman":"tîao"},"กัน":{"zh":"一起","en":"together","roman":"gan"},"ไหม":{"zh":"嗎、要不要（問句助詞）","en":"question particle","roman":"mǎi"},"เพื่อน":{"zh":"朋友","en":"friend","roman":"pʉ̂ʉan"},"คุย":{"zh":"聊天；交談","en":"chat; talk","roman":"kui"},"กับ":{"zh":"和；跟","en":"with","roman":"gàp"},"สนุก":{"zh":"有趣；好玩","en":"fun","roman":"sà-nùk"},"คิดถึง":{"zh":"想念","en":"miss; think of","roman":"kít-tʉ̌ng"},"กิน":{"zh":"吃","en":"eat","roman":"gin"},"ข้าว":{"zh":"飯、餐點","en":"rice / meal","roman":"kâao"},"อาหาร":{"zh":"食物","en":"food","roman":"aa-hǎan"},"อร่อย":{"zh":"好吃、美味","en":"delicious","roman":"à-rɔ̀i"},"ดื่ม":{"zh":"喝","en":"drink","roman":"dʉ̀ʉm"},"เผ็ด":{"zh":"辣","en":"spicy","roman":"pèt"},"พริก":{"zh":"辣椒","en":"chili","roman":"prík"},"ขอ":{"zh":"請求；請給","en":"request; ask for","roman":"kɔ̌ɔ"},"ไม่":{"zh":"不","en":"not","roman":"mâi"},"ใส่":{"zh":"加入；放入","en":"put in; add","roman":"sài"},"สถานี":{"zh":"車站、站","en":"station","roman":"sà-tǎa-nii"},"รถไฟ":{"zh":"火車","en":"train","roman":"rót-fai"},"ที่ไหน":{"zh":"哪裡","en":"where","roman":"tîi-nǎi"},"รถ":{"zh":"車；車輛","en":"vehicle","roman":"rót"},"รถเมล์":{"zh":"公車","en":"bus","roman":"rót-mee"},"ถนน":{"zh":"道路","en":"road","roman":"tà-nǒn"},"ตั๋ว":{"zh":"票","en":"ticket","roman":"dtǔua"},"สนามบิน":{"zh":"機場","en":"airport","roman":"sà-nǎam-bin"},"เดินทาง":{"zh":"旅行；移動","en":"travel","roman":"dəən-taang"},"ถึง":{"zh":"到達","en":"arrive","roman":"tʉ̌ng"},"การบ้าน":{"zh":"作業、功課","en":"homework","roman":"gaan-bâan"},"เรียน":{"zh":"學習；上課","en":"study; learn","roman":"riian"},"โรงเรียน":{"zh":"學校","en":"school","roman":"roong-riian"},"หนังสือ":{"zh":"書","en":"book","roman":"nǎng-sʉ̌ʉ"},"ครู":{"zh":"老師","en":"teacher","roman":"kruu"},"นักเรียน":{"zh":"學生","en":"student","roman":"nák-riian"},"ห้องเรียน":{"zh":"教室","en":"classroom","roman":"hɔ̂ng-riian"},"สอบ":{"zh":"考試","en":"take an exam","roman":"sɔ̀ɔp"},"เขียน":{"zh":"寫","en":"write","roman":"kǐian"},"อ่าน":{"zh":"閱讀","en":"read","roman":"àan"}};
const CORPUS=[{"thai":"ฉันชอบกินข้าว","zh":"我喜歡吃飯。","tokens":["ฉัน","ชอบ","กิน","ข้าว"]},{"thai":"ไปเที่ยวกันไหม","zh":"要不要一起出去玩？","tokens":["ไป","เที่ยว","กัน","ไหม"]},{"thai":"อาหารนี้อร่อย","zh":"這個食物很好吃。","tokens":["อาหาร","นี้","อร่อย"]},{"thai":"สถานีรถไฟอยู่ที่ไหน","zh":"火車站在哪裡？","tokens":["สถานี","รถไฟ","อยู่","ที่ไหน"]},{"thai":"วันนี้มีการบ้าน","zh":"今天有作業。","tokens":["วันนี้","มี","การบ้าน"]},{"thai":"ฉันอยากดื่มน้ำ","zh":"我想喝水。","tokens":["ฉัน","อยาก","ดื่ม","น้ำ"]},{"thai":"วันนี้ฉันอยู่บ้าน","zh":"我今天在家。","tokens":["วันนี้","ฉัน","อยู่","บ้าน"]},{"thai":"ฉันอยากนอน","zh":"我想睡覺。","tokens":["ฉัน","อยาก","นอน"]},{"thai":"ฉันคิดถึงเพื่อน","zh":"我想念朋友。","tokens":["ฉัน","คิดถึง","เพื่อน"]},{"thai":"ฉันชอบคุยกับเพื่อน","zh":"我喜歡和朋友聊天。","tokens":["ฉัน","ชอบ","คุย","กับ","เพื่อน"]},{"thai":"ขอไม่ใส่พริก","zh":"請不要加辣椒。","tokens":["ขอ","ไม่","ใส่","พริก"]},{"thai":"สนามบินอยู่ที่ไหน","zh":"機場在哪裡？","tokens":["สนามบิน","อยู่","ที่ไหน"]},{"thai":"ฉันมีตั๋วรถไฟ","zh":"我有火車票。","tokens":["ฉัน","มี","ตั๋ว","รถไฟ"]},{"thai":"ฉันอ่านหนังสือ","zh":"我在看書／讀書。","tokens":["ฉัน","อ่าน","หนังสือ"]},{"thai":"วันนี้มีสอบ","zh":"今天有考試。","tokens":["วันนี้","มี","สอบ"]}];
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
  return clean(output,4800);
}

function validateQuiz(payload){
  if(!payload||typeof payload!=='object'||!Array.isArray(payload.candidates)||payload.candidates.length<5||payload.candidates.length>20)throw Error('候選單字數量不正確');
  const score=payload.score===null?null:Number(payload.score);
  if(score!==null&&(!Number.isInteger(score)||score<0||score>5))throw Error('測驗分數不正確');
  const seen=new Set();
  const candidates=payload.candidates.map(c=>{
    const thai=clean(c?.thai,40),zh=clean(c?.zh,90);
    if(!/^[\u0e00-\u0e7f ]{1,40}$/.test(thai)||!zh||seen.has(thai)||!CANONICAL[thai]||CANONICAL[thai].zh!==zh)throw Error('候選單字格式或重複');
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


// Multi-stage, bounded plan: local tools -> AI proposal -> independent AI review -> dictionary-gated plan.
function validatePlan(payload){
  const fixed=validateQuiz(payload);
  const sentences=Array.isArray(payload.sentences)?payload.sentences.slice(0,15):[];
  if(!sentences.every(x=>x&&CORPUS.some(s=>s.thai===x.thai&&s.zh===x.zh)))throw Error('例句不屬於內建教材');
  return {...fixed,sentences:sentences.map(x=>({thai:x.thai,zh:x.zh}))};
}
function parseJSON(raw){
  const value=typeof raw==='string'?raw:'';
  try{return JSON.parse(value)}catch{}
  const a=value.indexOf('{'),b=value.lastIndexOf('}');
  if(a>=0&&b>a){try{return JSON.parse(value.slice(a,b+1))}catch{}}
  return null;
}
async function generateDeepPlan(env,input,origin){
  const allowed=new Set(input.candidates.map(w=>w.thai));
  const steps=[];
  const weak=input.candidates.filter(w=>w.incorrect>0)
   .sort((a,b)=>b.incorrect-a.incorrect||a.attempts-b.attempts);
  steps.push({tool:'read_wrong_answers',result:weak.slice(0,5).map(w=>w.thai)});
  const related=input.sentences.filter(s=>weak.some(w=>s.thai.includes(w.thai))).slice(0,5);
  steps.push({tool:'find_example_sentences',result:related.map(s=>s.thai)});
  const score=input.score;
  const focus=score===null?0:score<=2?3:score<=4?2:0;
  const first=[...weak.slice(0,focus),...input.candidates.filter(w=>w.attempts===0),...weak,...input.candidates];
  const fallback=[...new Set(first.map(x=>x.thai))].slice(0,5);
  steps.push({tool:'build_study_plan',result:{score,rulePriority:focus===3?'複習 3 個弱點':focus===2?'新舊混合':'探索新詞',safeCandidates:fallback}});
  const prompt='你是泰語學習規劃者。請先依弱點、未練習單字與相關固定教材，選恰好五個不同的候選泰文單字；請輸出唯一 JSON {"selected":["..."],"reason":"繁體中文一句原因"}。只能逐字複製 candidates 裡的 thai，不能新增或改寫任何泰文，也不能修改標準答案。答對 0-2 題時特別優先錯誤最多的三詞；3-4 題時結合舊詞與新詞；5 題全對時優先新詞。';
  let proposed=fallback,proposalReason='依固定規則優先安排弱點與新詞',modelProposed=false;
  try{
    const raw=await runAI(env,[{role:'system',content:prompt},{role:'user',content:JSON.stringify({score,candidates:input.candidates,related,ruleFallback:fallback})}],370);
    const p=parseJSON(raw);
    if(p&&Array.isArray(p.selected)&&p.selected.length===5&&new Set(p.selected).size===5&&p.selected.every(t=>allowed.has(t))){
      proposed=p.selected;
      proposalReason=clean(p.reason,180)||proposalReason;
      modelProposed=true;
    }
  }catch{}
  steps.push({tool:'model_propose_plan',result:proposed,modelProposed});
  // Reflection checks the previous candidate sequence; a safe swap must stay within the user's dictionary.
  let reflected=proposed,reviewed=false,reflectionReason='已檢查五題不重複且皆屬於詞庫';
  if(modelProposed){
    try{
      const reviewPrompt='你是泰文學習計畫審查員。檢查 proposed 是否符合 score / 弱點優先 / 五題不重複。只能從 candidates 選詞。只回 JSON {"approved":true,"reason":"繁體中文短評"} 或 {"approved":false,"swap_out":"原單字","swap_in":"候選單字","reason":"繁體中文短評"}，不得添加其他文字。';
      const raw=await runAI(env,[{role:'system',content:reviewPrompt},{role:'user',content:JSON.stringify({score,weak,proposed,candidates:input.candidates})}],270);
      const review=parseJSON(raw);
      if(review&&typeof review.approved==='boolean'){
        reviewed=true;reflectionReason=clean(review.reason,180)||reflectionReason;
        if(review.approved===false&&proposed.includes(review.swap_out)&&allowed.has(review.swap_in)&&!proposed.includes(review.swap_in)){
          reflected=proposed.map(t=>t===review.swap_out?review.swap_in:t);
        }
      }
    }catch{}
  }
  if(reflected.length!==5||new Set(reflected).size!==5||!reflected.every(t=>allowed.has(t)))reflected=fallback;
  steps.push({tool:'reflect_and_validate',result:reflected,modelReviewed:reviewed});
  return response({selected:reflected,reason:proposalReason,reflection:reflectionReason,
    steps,relatedSentences:related,modelProposed,modelReviewed:reviewed,
    note:'受限的多步驟規劃／反思；工具與輸出均受固定教材限制，不是無限制的自主 Agent。'},200,origin);
}
function validateExplanations(payload){
  if(!payload||!Array.isArray(payload.wrong)||payload.wrong.length<1||payload.wrong.length>5)throw Error('錯題數量無效');
  const used=new Set();
  return {wrong:payload.wrong.map(w=>{
    const thai=clean(w?.thai,45);
    const picked=clean(w?.picked,110);
    if(!CANONICAL[thai]||used.has(thai)||!picked||picked===CANONICAL[thai].zh)throw Error('錯題與原教材不一致');
    used.add(thai);
    return {thai,picked,correct:CANONICAL[thai].zh,english:CANONICAL[thai].en,
      examples:CORPUS.filter(s=>s.tokens.includes(thai)).slice(0,2).map(s=>({thai:s.thai,zh:s.zh}))};
  })};
}
function localWrongTips(wrong){
  return wrong.map(w=>({thai:w.thai,explanation:'你選了「'+w.picked+'」，但內建詞庫中「'+w.thai+'」的中文意思是「'+w.correct+'」。',
    tip:w.examples.length?'重新聽單字，並回到內建短句練習。':'先重聽這個單字，再用中文遮住答案自行回想。',source:'dictionary-rule'}));
}
async function generateWrongExplanations(env,input,origin){
  const fallback=localWrongTips(input.wrong);
  const system='你是泰文學習助教。輸出有效 JSON {"items":[{"thai":"原詞","explanation":"繁體中文一句短解釋","tip":"繁體中文一句練習建議"}]}。一個輸入錯題對應一個 item，順序相同。只能解釋 supplied wrong 裡的 thai、picked、correct、english 和 examples；不可創造泰文拼音、聲調、其他泰文句子或變更教材答案。每項 explanation 65 字內，tip 50 字內，文字專門比較使用者選錯的中文與正確中文。沒有可靠判斷時說明依內建教材。';
  let items=null;
  try{
    const raw=await runAI(env,[{role:'system',content:system},{role:'user',content:JSON.stringify(input)}],800);
    const value=parseJSON(raw);
    if(Array.isArray(value?.items)&&value.items.length===input.wrong.length&&value.items.every((w,i)=>
       w.thai===input.wrong[i].thai&&typeof w.explanation==='string'&&w.explanation.length>0&&w.explanation.length<=170&&
       typeof w.tip==='string'&&w.tip.length>0&&w.tip.length<=140)){
       items=value.items.map(w=>({thai:w.thai,explanation:w.explanation,tip:w.tip,source:'ai-generated-unverified'}));
    }
  }catch{}
  return response({items:items||fallback,source:items?'ai-generated-unverified':'dictionary-rule-fallback',
    notice:'正確答案來自固定詞庫，AI 僅提供可能的學習解釋，尚未經泰語教師核對。'},200,origin);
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
    if(!['/api/coach','/api/quiz','/api/plan','/api/explain'].includes(url.pathname))return response({error:'Not found'},404,origin);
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
      input=url.pathname==='/api/quiz'?validateQuiz(payload):url.pathname==='/api/plan'?validatePlan(payload):url.pathname==='/api/explain'?validateExplanations(payload):validate(payload);
    }catch(e){return response({error:String(e.message||'資料格式錯誤').slice(0,90)},400,origin)}
    if(!env.AI)return response({error:'AI binding unavailable'},503,origin);
    if(url.pathname==='/api/quiz')return generateAIQuiz(env,input,origin);
    if(url.pathname==='/api/plan')return generateDeepPlan(env,input,origin);
    if(url.pathname==='/api/explain')return generateWrongExplanations(env,input,origin);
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