// Greedy player: 4 actions/sec. Mirrors uptime/index.html formulas.
function run(aps,seed){let r=seed;const rnd=()=>(r=(r*16807)%2147483647)/2147483647;
const S={day:1,ideas:0,code:0,notes:0,shipped:0,stars:0,tot:0,up:{time:0,think:0,cron:0,ci:0,fan:0}};
const UP={time:l=>Math.ceil(5*1.8**l),think:l=>Math.ceil(3*1.7**l),cron:l=>Math.ceil(10*2**l),ci:l=>Math.ceil(8*1.9**l),fan:l=>Math.ceil(15*2.1**l)};
const tg=()=>(1+S.up.think)*(1+0.1*S.notes),sc=()=>Math.max(4,Math.ceil(20*1.05**S.shipped*0.85**S.up.ci));
while(S.tot<1000&&S.day<500){
 let buying=true;while(buying){buying=false;let best=null;for(const k in UP){const c=UP[k](S.up[k]);if(c<=S.stars&&(!best||c<best[1]))best=[k,c];}
  if(best){S.stars-=best[1];S.up[best[0]]++;buying=true;}}
 const len=60+10*S.up.time;
 for(let t=0;t<len;t++){
  if(S.up.cron){S.ideas+=tg()*S.up.cron*.5;const c=Math.min(S.ideas,S.up.cron);S.ideas-=c;S.code+=3*c;}
  for(let a=0;a<aps;a++){
   if(S.code>=sc()){S.code-=sc();S.shipped++;}
   else if(S.ideas>=5&&S.day<=3&&S.notes<20*S.day){S.ideas-=5;S.notes++;}
   else if(S.ideas>=1&&S.ideas*3+S.code>=sc()){S.ideas--;S.code+=3;}
   else S.ideas+=tg();}}
 let g=0;for(let i=0;i<S.shipped;i++)g+=rnd()<.6?1+Math.floor(rnd()*3):0;
 g=Math.round(g*(1+.25*S.up.fan)*(1+S.day*.02));S.stars+=g;S.tot+=g;S.ideas=S.code=0;
 if(S.day<=3||S.day%3==0)console.log(`aps${aps} day ${S.day}: shipped ${S.shipped} +${g}★ tot ${S.tot} up ${JSON.stringify(S.up)}`);
 S.day++;}
return S.day-1;}
for(const aps of[2,5])console.log("aps",aps,"days to 1000:",run(aps,42));
