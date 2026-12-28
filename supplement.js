// 本地练习：题干与网页原句分开保存，不将例句发往外部服务。
const rows = `resistance|B2|The proposed tax faced fierce ______ from residents who opposed it.|acceptance|接受|dependence|依赖
broadly|B2|The two plans are ______ similar, although many small details differ.|narrowly|勉强地；狭义地|precisely|精确地
benchmarks|C1|We use last year's results as ______ against which to measure our progress.|obstacles|障碍|shortcomings|缺点
bearing|C1|A worn ball ______ caused the wheel to grind as it turned.|boundary|边界|balance|平衡
proportionate|C1|The penalty should be ______ to the seriousness of the offence, neither too harsh nor too mild.|unrelated|无关的|identical|完全相同的
trojan horse|C1|The gift was a ______: it looked harmless but concealed a threat.|trade barrier|贸易壁垒|safety net|安全网
consumption|B2|The label warns that this liquid is not fit for human ______.|production|生产|distribution|分配
dopamine|C2|The loss of neurons that produce ______ in the substantia nigra is a hallmark of Parkinson's disease.|insulin|胰岛素|cortisol|皮质醇
regime|B3|The military ______ banned elections and ruled the country for decades.|landscape|地貌|narrative|叙事
censorship|C1|Officials cut every scene critical of the government, a clear case of ______.|journalism|新闻业|scholarship|学术研究
obsession|B3|His interest in chess became an ______; he could think of nothing else.|indifference|漠不关心|illusion|错觉
strictly|B2|Smoking is ______ prohibited in every part of the building, without exception.|loosely|宽松地|randomly|随机地
velocity|C1|Unlike speed, ______ specifies both how fast an object moves and in which direction.|density|密度|temperature|温度
monopoly|B3|As the only legal supplier, the company held a ______ on salt sales.|partnership|合作关系|shortage|短缺
swallowed|B1|The tiny village was gradually ______ up by the expanding city.|carved|雕刻|stitched|缝合
fabless|C3|A chip designer that owns no fabrication plants and outsources all manufacturing is called ______.|vertically integrated|垂直整合的|self-sufficient|自给自足的
unemployed|A3|After losing her job, she was ______ for six months before finding work.|employed|受雇的|promoted|获晋升的
genuinely|B2|He wasn't pretending; he was ______ pleased to see us.|reluctantly|不情愿地|accidentally|意外地
serendipity|C2|Finding the perfect book by happy accident was a moment of pure ______.|misfortune|不幸|certainty|确定性
light the fuse|B3|To start the fireworks, use a long match to ______ and then step away.|cut the rope|剪断绳子|close the lid|盖上盖子
flooded|B1|After the river burst its banks, the entire basement was ______ with muddy water.|drained|排干的|dusted|撒上粉末的
prioritize|B3|With limited time, we must ______ the most urgent cases and handle those first.|postpone|推迟|eliminate|消除
overstate|C1|Calling a minor delay a disaster would ______ the seriousness of the problem.|understate|轻描淡写|conceal|隐瞒
massive|B1|The project required a ______ investment of several billion dollars.|tiny|极小的|modest|适度的
implications|B3|We need to consider the long-term ______ of this decision before we act.|objections|反对意见|instructions|指令
reinforcement|C1|Giving a dog a treat after it obeys a command is an example of positive ______.|deterioration|恶化|replacement|替换
snitch|C1|The gang called him a ______ because he secretly reported them to the police.|bystander|旁观者|recruit|新成员
inform|B1|Please ______ all passengers of the new departure time.|mislead|误导|persuade|说服
ensembles|C1|The festival featured several chamber music ______, each made up of four musicians.|soloists|独奏者|audiences|观众
assessment|B2|The teacher used a short quiz to make an ______ of each student's progress.|announcement|公告|extension|延长
alignment|C1|The treaty signalled a closer political ______ between the two former rivals.|separation|分离|dispute|争端
evaluator|C1|An independent ______ scored each proposal against the published criteria.|applicant|申请人|spectator|观众`;
export const deck=new Map(rows.split('\n').map(line=>{
 const [key,level,prompt,a,b,c,d]=line.split('|');
 return [key,{level,prompt,distractors:[{word:a,meaning:b},{word:c,meaning:d}]}];
}));
const norm=s=>s.trim().toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ');
export const quizSignature=w=>JSON.stringify([w.text||'',w.translation||'',w.context||'']);
export function validQuiz(w){
 const q=w?.quiz;
 if(q?.version!==2 || q.signature!==quizSignature(w) || q.correct!==w.text?.trim() || !Array.isArray(q.options) || q.options.length!==3)return false;
 if(!q.options.every(o=>typeof o?.word==='string' && o.word.trim() && typeof o.meaning==='string' && o.meaning.trim()))return false;
 return new Set(q.options.map(o=>norm(o.word))).size===3 && q.options.some(o=>o.word===q.correct && o.meaning===w.translation.trim());
}
export function fill(words){
 let changed=0;
 for(const w of Object.values(words)){
   if(typeof w?.text!=='string' || typeof w.translation!=='string' || !w.translation.trim())continue;
   const row=deck.get(norm(w.text));if(!row || validQuiz(w))continue;
   const correct=w.text.trim();
   const options=[{word:correct,meaning:w.translation.trim()},...row.distractors.map(o=>({...o}))];
   for(let i=2;i>0;i--){const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]];}
   w.quiz={version:2,signature:quizSignature(w),correct,options,prompt:row.prompt};changed++;
 }
 return changed;
}
