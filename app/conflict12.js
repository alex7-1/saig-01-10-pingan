'use strict'
function conflictEvidence(f) {
 const m=f.m
 const reference=Math.max(m.冲突||0,m.激烈推打||0)
 const strike=Math.max(m.挥击||0,m.推搡||0,m.激烈推打||0)
 const social=Math.max(m.摆拍||0,m.庆祝||0,m.玩闹||0)
 if(m.挥击&&social>=24.5&&social>strike-.1&&strike<reference+1)return {pause:true,label:'可能在合影或玩闹'}
 const alternatives=[['舞台动作',Math.max(m.舞台武术||0,m.排练||0)],['舞蹈',m.双人舞],['击掌',m.击掌],['拥抱',m.拥抱]]
 const best=alternatives.filter(x=>Number.isFinite(x[1])).sort((a,b)=>b[1]-a[1])[0]
 if(best&&best[1]>=25&&best[1]>reference+.25)return {pause:true,label:best[0]+'更相似'}
 if(m.玩闹>=27&&m.玩闹>=reference-1.1&&m.玩闹>=m.激烈推打-.7)return {pause:true,label:'推打或玩闹，需看前后图'}
 return {pause:false,label:'缺少明确对照'}
}
