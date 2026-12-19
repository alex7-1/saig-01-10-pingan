'use strict';
function routePanel(){
 const rows=tracks.filter(x=>x.score>=cut);
 return `<div class="between"><b>候选轨迹 · ${rows.length} 张</b><span class="tag">${new Set(rows.map(x=>x.f.cam)).size} 个点位</span></div>${mapView([],byId(focusId).cam,rows.map(x=>x.f))}<label>相似度下限　${Math.round(cut*100)}%<input aria-label="相似度下限" id="cut" type="range" min="20" max="99" value="${Math.round(cut*100)}"></label><small>按时间排列 · 相似度不代表同一目标</small>`
}
function showRoute(){
 const rows=tracks.filter(x=>x.score>=cut);
 $('#results').innerHTML=`<div class="grid">${rows.map(({f,score},i)=>tile(f,btn('送复核','send:7:'+f.id,'tiny')+btn('查看','frame:'+f.id,'tiny'),'<div id="route'+f.cam+'" class="between"><b>'+pad(i+1)+'　'+cams[f.cam]+'</b><span class="tag">'+Math.round(score*100)+'%</span></div><small>'+day(f.t)+'</small>')).join('')}</div>`;
 $('#cut').onchange=e=>{cut=+e.target.value/100;analysisView()}
}
function lookup(){
 $('#view').innerHTML=`<div class="stack"><form id="find" class="card filter"><label class="block query">描述画面<input id="query" value="${esc(query)}" placeholder="下午3点后穿红外套、背黑色双肩包的人" maxlength="120"></label>${select('点位','location',cams,found?.cam??-1,'全部点位')+field('开始','begin',found?.begin||'00:00','time')+field('结束','end',found?.end||'23:59','time')}<button class="primary">查找图片</button></form>
 <div class="actions">${['红外套黑背包','黄色行李箱','骑自行车','坐着看书'].map((q,i)=>btn(q,'example:'+i,'tiny')).join('') }${btn('重置','reset','flat tiny')}</div><div id="results"></div></div>`;
 $('#find').onsubmit=e=>{
 e.preventDefault();query=$('#query').value.trim();const start=performance.now();
 found=search(query,+$('#location').value,$('#begin').value||'00:00',$('#end').value||'23:59');
 found.ms=Math.ceil(performance.now()-start);lookup()
 };
 const rows=found?.rows||D.frames.slice().reverse().map(f=>({f}));
 const unknown=query&&found&&!found.keys.length&&!/点|时|号|路口|拱门|广场|江桥/.test(query);
 $('#results').innerHTML=(unknown?'<div class="note amber">描述未覆盖，请换成颜色、物品或动作。</div>':`<div class="between cardhead"><h2>${found?'相似图片':'最近图片'}　<small>${rows.length} 张</small></h2><small>${found?esc(found.keys.join(' · '))+'　排序 '+found.ms+' 毫秒':'支持常用外观、动作和物品词'}</small></div><div class="grid">${rows.map(({f},i)=>tile(f,btn('导出','save:'+f.id,'primary tiny')+btn('送复核','send:9:'+f.id,'tiny'),'<div class="between"><b>'+pad(i+1)+'</b><small>'+day(f.t)+'</small></div>')).join('')}</div>${rows.length?'':'<p class="empty">此时间和点位没有图片</p>'}`)
}
Object.assign(handlers,{
 track:async()=>{
 const f=byId(focusId),b=possible(f)[targetIdx];if(!b)return;
 const t=performance.now();tracks=await waitFor('检索相似外观',()=>track(f,b));analysisView();
 toast('检索用时 '+((performance.now()-t)/1000).toFixed(2)+' 秒')
 },
 route:i=>{const el=$('#route'+i);if(el)el.scrollIntoView({block:'center'});else toast('此点位暂无候选')},
 example:i=>{$('#query').value=['红外套黑背包','黄色行李箱','骑自行车','坐着看书'][i];$('#find').requestSubmit()},
 reset:()=>{query='';found=null;lookup()},
 save:id=>savePic(byId(id)),
 send:async(n,id)=>{
 const f=byId(id),k=+n===7?'相似外观 · '+shapeLabel(possible(byId(focusId))[targetIdx])+' · '+cams[byId(focusId).cam]+'起查':'查图候选 · '+(found?.keys.join('、')||'按时间与点位');
 const before=D.events.length;
 record(+n,f,k, +n===7?tracks.filter(x=>x.score>=cut).map(x=>x.f.id):[id],id);
 if(before===D.events.length){toast('已在复核列表');return}
 try{await persist()}catch(e){D.events.shift();D.next--;throw e}
 toast('已送至值班中心')
 }
});
login()
