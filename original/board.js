'use strict';
function streets(){
 let houses='';
 for(let x=-60;x<730;x+=106)for(let y=-100;y<600;y+=88){
 const grass=(x*11+y*13)%7===0;
 houses+=`<rect x="${x}" y="${y}" width="94" height="76" rx="8" fill="${grass?'#b7d9c1':'#dce4e6'}"/>`;
 if(!grass)for(let j=0;j<4;j++)houses+=`<rect x="${x+8+j%2*42}" y="${y+7+Math.floor(j/2)*33}" width="${j===2?26:36}" height="27" rx="3" fill="#cbd7db" stroke="#bfcfd5"/>`
 }
 return `<g transform="rotate(-12 300 225)">${houses}</g><path d="M-60 300 Q120 480 280 318 T680 150" fill="none" stroke="#a0d5cc" stroke-width="97"/><path d="M-60 300 Q120 480 280 318 T680 150" fill="none" stroke="#8ac5df" stroke-width="68"/><path d="M-15 165L185 182 588 -10 M175 -12L330 475 M460 -12L490 124 437 477 M-25 305L640 242" stroke="#cad8dc" stroke-width="23" fill="none"/><path d="M-15 165L185 182 588 -10 M175 -12L330 475 M460 -12L490 124 437 477 M-25 305L640 242" stroke="white" stroke-width="18" fill="none"/><circle cx="303" cy="276" r="21" fill="#edf3ee" stroke="white" stroke-width="9"/><circle cx="303" cy="276" r="12" fill="#9bd5cd"/>`
}
function mapView(events,on,route=null){
 const ref=route||events,locs=route?.map(f=>points[f.cam].map((v,j)=>v*(j?4.5:6)).join(',')).join(' ');
 return `<div class="map"><svg viewBox="0 0 600 450" preserveAspectRatio="none" aria-hidden="true">${streets()}${route?'<polyline points="'+locs+'" fill="none" stroke="#087267" stroke-width="6" stroke-linecap="round" stroke-dasharray="12 6"/>':''}</svg>
 ${cams.map((n,i)=>{const count=ref.filter(f=>f.cam===i).length,order=ref.findIndex(f=>f.cam===i);return btn('<b>'+(route?(order<0?'–':order+1):count)+'</b><span>'+n+'</span>',route?'route:'+i:'pin:'+i,'pin '+(on===i?'on':''),'style="left:'+points[i][0]+'%;top:'+points[i][1]+'%"')}).join('')}</div>`
}
function stats(labels,values){
 return '<div class="summary">'+labels.map((v,i)=>`<div class="stat"><div><small>${v}</small><strong>${values[i]}</strong></div><i>${['▤','◷','◎','✓'][i]}</i></div>`).join('')+'</div>'
}
const titleBar=(title,right='')=>`<div class="between cardhead"><h2>${title}</h2>${right}</div>`;
const badge=i=>`<span class="state s${i}">${statuses[i]}</span>`;
function board(){
 if(!D.events.length&&!D.frames.length){$('#view').innerHTML=empty();return}
 const all=D.events.filter(e=>!kind||e.n===kind),pool=all.filter(e=>state<0||state===e.state),rows=pool.filter(e=>point<0||point===e.cam),cur=rows.find(e=>e.id===selected)||rows[0];
 selected=cur?.id||0;
 const counter=i=>D.events.filter(e=>e.state===i).length;
 $('#view').innerHTML=stats(['提示总数','待复核','待处置','已处置'],[D.events.length,counter(0),counter(1),counter(3)])+
 `<div class="board"><article class="card">${titleBar('街区点位',btn(point<0?'全部点位':'清除筛选','pin:-1','flat tiny'))}<div class="geo">${mapView(pool,cur?.cam??point)}<div class="places">
 ${cams.map((s,i)=>`<div class="cam" data-act="pin:${i}"><span><em>0${i+1}</em>${s}</span><small>${pool.filter(x=>x.cam===i).length} 条　›</small></div>`).join('')}</div></div><small>模拟街区　·　点位数字随筛选更新</small></article>
 <article class="card stack" id="queue"><div class="between"><h2>提示列表　<small>${rows.length} 条</small></h2>${EDITION&&EDITION!==10?'':'<select aria-label="类别" id="category" style="width:116px;padding:6px">'+opts(names.slice(0,10),kind)+'</select>'}</div>
 <div class="tabs">${['全部',...statuses].map((s,i)=>btn(s,'filter:'+(i-1),state===i-1?'on':'')).join('')}</div>
 <div class="list">${rows.map(e=>btn(shot(byId(e.fid))+'<span><span class="between"><b>'+names[e.n]+'</b>'+badge(e.state)+'</span><small>'+cams[e.cam]+'　'+clock(e.t)+'</small></span>','choose:'+e.id,'incident '+(selected===e.id?'on':''))).join('')||'<p class="empty">当前没有提示</p>'}</div></article>
 <article class="card stack" id="case">${cur?detail(cur):'<p class="empty">暂无可复核的图片</p>'}</article></div>`;
 if($('#category'))$('#category').onchange=e=>{kind=+e.target.value;point=-1;board()}
}
function detail(e){
 const f=byId(e.fid);
 return `<div class="between"><h2>人工复核</h2><small>编号　${pad(e.n)}-${String(e.id).padStart(4,'0')}</small></div>
 ${shot(f,'preview','zoom:'+f.id)}<div><div class="between"><h3>${names[e.n]}</h3>${badge(e.state)}</div><p style="margin:6px 0">${esc(e.msg)}</p><small>${cams[e.cam]} · ${day(f.t)} ${clock(f.t)}</small></div>
 ${e.refs.length>1?strip(e.refs.map(byId),f.id,'zoom'):''}
 <div class="actions">${e.state===0?btn('确认','review:1','primary')+btn('误报','review:2'):e.state===1?btn('已处置','review:3','primary')+btn('更正','review:0'):btn('更正','review:0') }${EDITION===10?'':btn('看分析','source:'+e.n+':'+e.fid,'flat')}</div>
 <hr><h3>操作记录</h3><div class="trail"><div>进入复核<small>${day(e.created)}　${clock(e.created)}</small></div>${e.logs.map(l=>`<div><b>${statuses[l.to]}</b>　${esc(l.reason)}<small>${esc(l.seat)}　${day(l.at)} ${clock(l.at)}</small></div>`).join('')}</div>`
}
function daily(){
 const r=report(date);
 $('#view').innerHTML=`<div class="between cardhead"><input type="date" id="reportDate" aria-label="日报日期" style="width:170px" value="${date}">${btn('导出日报','export','primary')}</div>`+
 stats(['新收提示','未复核','待处置','复核率'],[r.entries.length,r.totals[0],r.totals[1],r.rate+'%'])+
 `<div class="stack"><article class="card">${titleBar('值班日报','<small>按接收日汇总 · 当前状态</small>')}<div class="wrap">${statuses.map((s,i)=>'<span class="rstat">'+badge(i)+' '+r.totals[i]+'</span>').join('')}</div>
 <div class="data"><table><thead><tr><th>编号</th><th>点位</th><th>提示</th><th>状态</th><th>接收时间</th></tr></thead><tbody>${r.entries.map(e=>`<tr><td>${btn('#'+e.id,'choose:'+e.id,'flat tiny')}</td><td>${cams[e.cam]}</td><td>${esc(e.msg)}</td><td>${badge(e.state)}</td><td>${clock(e.created)}</td></tr>`).join('')}</tbody></table></div></article>
 <article class="card stack"><h2>当日操作 · ${r.changes.length}</h2>${r.changes.map(l=>`<div class="trail">#${l.id}　${clock(l.at)}　${esc(l.seat)}　${statuses[l.from]} → ${statuses[l.to]}　${esc(l.reason)}</div>`).join('')||'<small>没有操作</small>'}</article></div>`;
 $('#reportDate').onchange=e=>{date=e.target.value||day(Date.now());daily()}
}
Object.assign(handlers,{
 pin:i=>{point=+i;selected=0;board();if(innerWidth<640)$('#queue').scrollIntoView()},
 filter:i=>{state=+i;selected=0;board()},
 choose:i=>{selected=+i;if(tab!==10){point=state=-1;kind=0;tab=10;render()}else{const y=$('.list').scrollTop;board();$('.list').scrollTop=y}if(innerWidth<640)$('#case').scrollIntoView()},
 source:(n,id)=>navigate(+n,id),
 review:i=>{
 const prompts=['更正原因','确认依据','误报原因','处置措施'],titles=['重新复核','确认提示','登记误报','登记处置'];
 dialog(titles[i],`<label class="block">${prompts[i]}<textarea rows="3" id="reason" required maxlength="160"></textarea></label><small>记录席位　${esc(activeName)}</small>${btn('保存记录','decide:'+i,'primary')}`);$('#reason').focus()
 },
 decide:async i=>{
 const e=D.events.find(x=>x.id===selected),old=e.state;
 if(!review(e,+i,activeName,$('#reason').value))throw Error('请填写记录并核对状态');
 try{await persist()}catch(err){e.logs.pop();e.state=old;throw err}
 pop.close();state=-1;board();toast('已记录')
 },
 export:()=>{
 const r=report(date),txt=['平安街区　值班日报　'+date+'（北京时间）','仅限本机和导师席 · 含人工复核记录','接收 '+r.entries.length+' 条　复核率 '+r.rate+'%',statuses.map((s,i)=>s+' '+r.totals[i]).join('　'),'交接编号　'+(r.entries.filter(e=>e.state<2).map(e=>'#'+e.id).join('、')||'无'),'','当日接收（当前状态）',...r.entries.map(e=>'#'+e.id+' '+clock(e.created)+' '+names[e.n]+' '+cams[e.cam]+' '+imgLabel(byId(e.fid))+' '+e.msg+' '+statuses[e.state]),'','当日操作',...r.changes.map(l=>'#'+l.id+' '+clock(l.at)+' '+l.seat+' '+statuses[l.from]+' → '+statuses[l.to]+' '+l.reason)].join('\r\n');
 download('值班日报-'+date+'.txt','\uFEFF'+txt)
 }
})
