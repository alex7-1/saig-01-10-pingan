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
const titleBar=(title,right='')=>`<div class="between cardhead"><h2>${title}</h2>${right}</div>`;
const badge=i=>`<span class="state s${i}">${statuses[i]}</span>`;
function board(){
 const cards=Casebook.events();if($('.scope15')){$('.shiftBar')?.remove();$('.scope15').outerHTML=Casebook.chooser()}
 if(!cards.length&&!Casebook.frames().length){$('#view').innerHTML=empty();return}
 const all=cards.filter(e=>(!kind||e.n===kind)&&(typeof StreetUI==='undefined'||StreetUI.matches(e))),pool=all.filter(e=>state<0||state===4&&e.state>0||state===e.state),rows=pool.filter(e=>point<0||point===e.cam),cur=rows.find(e=>e.id===selected)||rows[0];
 selected=cur?.id||0;
 if(Casebook.scope==='demo'&&!kind)rows.sort((a,b)=>Number(b.n===1)-Number(a.n===1))
 const counter=i=>cards.filter(e=>e.state===i).length;
 $('#view').innerHTML=noticeSummary()+stats(['提示总数','待复核','待处置','已处置'],[cards.length,counter(0),counter(1),counter(3)])+
 `<div class="board"><article class="card">${titleBar('街区点位',btn(point<0?'全部点位':'清除筛选','pin:-1','flat tiny'))}<div class="geo">${mapView(pool,cur?.cam??point)}<div class="places">
 ${cams.map((s,i)=>`<button type="button" class="cam" data-act="pin:${i}" data-cam="${i}"><span><em>0${i+1}</em>${s}</span><small>${pool.filter(x=>x.cam===i).length} 条　›</small></button>`).join('')}</div></div><small>模拟街区　·　点位数字随筛选更新</small></article>
 <article class="card stack" id="queue"><div class="between"><h2>提示列表　<small>${rows.length} 条</small></h2>${EDITION&&EDITION!==10?'':'<select aria-label="类别" id="category" style="width:116px;padding:6px">'+opts(names.slice(0,10),kind)+'</select>'}</div>
 <div class="tabs">${state===4?btn("已复核","filter:-1","on"):""}${['全部',...statuses].map((s,i)=>btn(s,'filter:'+(i-1),state===i-1?'on':'')).join('')}</div>
 <div class="list">${rows.map(e=>btn(shot(byId(e.work15?.fid||e.fid))+'<span><span class="between"><b>'+(e.work15?'工单 · ':'')+names[e.n]+'</b>'+badge(e.state)+'</span><small>'+Casebook.number(e)+' · '+esc(e.pointName||cams[e.cam])+'　'+clock(e.t)+'</small></span>','choose:'+e.id,'incident '+(selected===e.id?'on':''))).join('')||'<p class="empty">当前没有提示</p>'}</div></article>
 <article class="card stack" id="case">${cur?detail(cur):'<p class="empty">暂无可复核的图片</p>'}</article></div>`;
 if($('#category'))$('#category').onchange=e=>{kind=+e.target.value;point=-1;board()}
 if(typeof StreetUI!=='undefined')StreetUI.enhance(cards,cur)
}
function detail(e){
 const f=byId(e.fid);
 return `<div class="between"><h2>人工复核</h2><small>${e.work15?'工单':'编号'}　${Casebook.number(e)}</small></div>
 ${typeof Work15!=='undefined'?Work15.preview(e,f):shot(f,'preview','zoom:'+f.id)}<div><div class="between"><h3>${names[e.n]}</h3>${badge(e.state)}</div><p style="margin:6px 0">${esc(e.msg)}</p><small>${esc(e.pointName||cams[e.cam])} · ${day(f.t)} ${clock(f.t)}</small></div>
 ${typeof Work15!=='undefined'?Work15.details(e):''}${ReviewDesk.material(e)}${e.n===1?Hub.checked(f):''}${Casebook.task(e)}${Shift.details(e)}
 ${e.retrospective?'<span class="tag">历史复查</span>':''}
 ${Casebook.links(byId(e.work15?.fid)||f,e.n)}
 ${e.refs.length>1?strip(e.refs.map(byId),f.id,'zoom'):''}
 <div class="actions">${e.ticket||e.shared?'':e.state===0?btn('确认','review:1','primary')+btn('误报','review:2'):e.state===1?btn('已处置','review:3','primary')+btn('更正','review:0'):btn('更正','review:0') }${EDITION===10||e.metaOnly?'':btn('看分析','source:'+e.n+':'+e.fid,'flat')}</div>
 <div class="actions">${e.rules?btn('当时设置','rulesAt:'+e.id,'tiny'):''}${btn('查日报','caseReport:'+e.id,'tiny')}${e.metaOnly?'':btn('同图分析','inspect:'+(e.work15?.fid||f.id),'tiny')}</div>
 ${noticeFor(e)}<hr><h3>操作记录</h3><div class="trail"><div>进入复核<small>${day(e.created)}　${clock(e.created)}</small></div>${typeof Work15!=='undefined'?Work15.timeline(e):''}${e.logs.map(l=>`<div><b>${esc(reportAction(l))}</b>　${esc(l.reason)}<small>${esc(l.seat)}　${day(l.at)} ${clock(l.at)}</small></div>`).join('')}</div>`
}
Object.assign(handlers,{
 pin:i=>{point=+i;selected=0;board();if(innerWidth<640)$('#queue').scrollIntoView()},
 filter:i=>{state=+i;selected=0;board()},
 choose:i=>{const e=Casebook.lookup(i);if(!e)throw Error('原记录不存在');const switched=Casebook.scope!==Casebook.lane(e);Casebook.showRecord(e);selected=e.id;if(tab!==10||switched||kind&&kind!==e.n||point>=0&&point!==e.cam||state>=0&&!(state===4?e.state>0:state===e.state)){point=state=-1;kind=0;tab=10;render()}else{const y=$('.list')?.scrollTop||0;board();if($('.list'))$('.list').scrollTop=y}if(innerWidth<640)$('#case').scrollIntoView()},
 source:(n,id)=>{const e=Casebook.lookup(selected);if(!e||e.fid!==id||e.n!==+n)throw Error('请重新选择提示');Casebook.showRecord(e);if(!openResearch(e))navigate(+n,id)},
 caseReport:id=>{const e=Casebook.lookup(id);if(!e)return;Casebook.showRecord(e);date=day(e.created);drill={n:e.n,cam:e.cam,s:-1};reportContext=null;tab=11;render();$('#dayResults')?.scrollIntoView()},
 review:i=>{
 const row=Casebook.lookup(selected);Casebook.pin(row);
 const prompts=['更正原因','确认依据','误报原因','处置措施'],titles=['重新复核','确认提示','登记误报','登记处置'];
 dialog(titles[i],`<b>${Casebook.number(row)} · ${named(row.n)}</b><small>${esc(row.msg)}</small>${ReviewDesk.reason(row,i)}<label class="block">${prompts[i]}<textarea rows="3" id="reason" placeholder="${esc(ReviewDesk.placeholder(row,i))}" required maxlength="160"></textarea></label><small>记录席位　${esc(activeName)}</small>${btn('保存记录','decide:'+i,'primary')}`);$('#reason').focus()
 },
 decide:async i=>{
 const e=Casebook.check(),old=e.state;
 if(!review(e,+i,activeName,$('#reason').value))throw Error('请填写记录并核对状态');
 const cause=$('#reason').dataset.cause
 if(+i===2&&cause&&($('#reason').value===cause||$('#reason').value.startsWith(cause+'，')))e.logs.at(-1).cause=cause
 try{await persist()}catch(err){e.logs.pop();e.state=old;throw err}
 pop.close();state=-1;handlers.choose(e.id);toast('已记录')
 },
 export:()=>{
 const r=report(date),txt=dayText(r,date)
 download('值班日报-'+date+'.txt','\uFEFF'+txt)
 }
})
