const ORIGIN='https://linfish113-2.github.io',MODEL='@cf/google/gemma-4-26b-a4b-it',QWEN_MODEL='@cf/qwen/qwen3.8-27b',PROMPT="你是謹慎熟悉繁體中文與泰文的老師，將中文自然翻成泰文或拆解泰文。只輸出 JSON 物件，欄位 thai,zh,en,explanation,words，其中 words 為 {thai,zh,en} 陣列，詞彙必須在完整泰文中。不要生成拼音或聲調。翻譯我想喝水時，泰文應是 ฉันอยากดื่มน้ำ，繁體中文是我想喝水。若 speaker 不指定，不亂添加性別助詞。內容均標為待核對。";
function send(body,status=200,origin=''){const h={'Content-Type':'application/json','Cache-Control':'no-store'};if(origin===ORIGIN)h['Access-Control-Allow-Origin']=ORIGIN;return new Response(JSON.stringify(body),{status,headers:h})}
function check(x){return x&&typeof x.thai==='string'&&/[\u0e00-\u0e7f]/.test(x.thai)&&typeof x.zh==='string'&&/[\u3400-\u9fff]/.test(x.zh)&&typeof x.en==='string'&&typeof x.explanation==='string'&&Array.isArray(x.words)&&x.words.length>0&&x.words.length<=15&&x.words.every(w=>typeof w.thai==='string'&&x.thai.includes(w.thai)&&typeof w.zh==='string'&&typeof w.en==='string')}
export default{async fetch(request,env){
 const origin=request.headers.get('Origin'),path=new URL(request.url).pathname;
 if(request.method==='OPTIONS')return origin===ORIGIN?new Response(null,{status:204,headers:{'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type'}}):new Response(null,{status:403});
 if(request.method==='GET'&&path==='/health')return send({ok:true,models:{default:MODEL,optional:QWEN_MODEL},limiter:!!env.TRANSLATE_LIMITER&&!!env.TRANSLATE_GLOBAL});
 if(path!=='/api/learn')return send({error:'Not found'},404,origin);
 if(request.method!=='POST'||origin!==ORIGIN)return send({ok:false,error:'Request denied'},403,origin);
 if(!env.AI||!env.TRANSLATE_LIMITER||!env.TRANSLATE_GLOBAL)return send({ok:false,error:'Service not ready'},503,origin);
 if(Number(request.headers.get('content-length')||0)>3000)return send({ok:false,error:'Too long'},413,origin);
 const [p,g]=await Promise.all([env.TRANSLATE_LIMITER.limit({key:(request.headers.get('CF-Connecting-IP')||'unknown').slice(0,80)}),env.TRANSLATE_GLOBAL.limit({key:'all'})]);
 if(!p.success||!g.success)return send({ok:false,error:'AI 使用太頻繁，請稍後重試'},429,origin);
 let x;try{const raw=await request.text();if(raw.length>3000)throw Error();x=JSON.parse(raw)}catch{return send({ok:false,error:'Invalid JSON'},400,origin)}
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