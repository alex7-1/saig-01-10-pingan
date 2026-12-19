// Included inside Assessment, exclusively on the separate verification page.
 function evidence15(n){
  const ev=Evidence16,site=ev.currentSrv,kit=ev.currentKit,online=ev.route,offline=ev.local
  const {site:s,kit:k,firstSite:fs,firstKit:fk,oldSite:os,oldKit:ok,streetSite:ss,streetKit:sk}=ev.extra
  const titles={dense:'密集',far:'远距',occluded:'遮挡',motor:'机动车',bike:'骑行'}
  const trial=ev.field
  const larger=()=>h3('其他公开图 · 469 张')+note('这批照片在首次测试前锁定。330 张以一两人为主，另有多人及交通场景。与上面的专项图分开看。下列数字为首次测试结果。')
  const pass=rows=>rows.filter(r=>Math.abs(r.count-r.ref)*10<=r.ref).length
  const speed=([yes,all,lo,hi])=>counter(yes,all)+' · '+lo+'–'+hi+' 毫秒'
  const score=rows=>{
   const [ref,saw,ok]=rows.t
   return group(stat(counter(ok,ref),'正确 / 标注'),stat(pct(ok,ref),'找回率'),stat(pct(ok,saw),'框命中率'))+
    rows.totals.map(([a,b,c],i)=>line(names2[i]+' · 正确 '+c,'标注 '+a+' · 检出 '+b)).join('')
  }
  const h3=k=>'<h3>'+k+'</h3>'
  const more=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>'
  const when=()=>note('时间为预载后同一台测试电脑的本地运行结果。本站复现使用服务器程序，未经过公网。离线版使用独立显卡。')
  const live=info=>line('公网一秒内',speed(info))+note('此前在原站测 7 张合成图，含传输时间。未计首次载入和相机启动，当前网络和设备速度会有差异。')
  const blank=()=>note('这批共 56 张，来自 Open Images 测试集和验证集。先固定分组，再按原标注盲测。同图复测与第一次成绩分开看。')
  const detail=(s,k)=>{
    const rows=n===1?s.people:s.road,other=n===1?k.people:k.road
    return more('逐张比对 · '+rows.length+' 张',rows.map((x,i)=>{
      const b=other[i],tag=titles[x.g]+pad(x.i)
      const title=tag+'　'+(n===1?'标注 '+x.ref+'　本站 '+x.count+'　离线 '+b.count:x.id)
      return more(title,(n===1?line('图片编号',x.id)+line('人数误差',pct(Math.abs(x.count-x.ref),x.ref)+' / '+pct(Math.abs(b.count-x.ref),x.ref)):
        '<b>本站复现</b>'+traffic(x.score)+'<b>离线版</b>'+traffic(b.score))+
        line('耗时',x.ms+' / '+b.ms+' 毫秒')+(x.note?note('目视复查 · '+esc(x.note)):''))
    }).join('')+note('两列数据都按本站复现、离线版排列。场景说明用于查错，不参与打分。'))
  }
  const hour=()=>{const count=ev.test.reduce((v,r)=>v+r[n===2?2:3],0)
   return line('合成负例',count+' 次事件 / 3606 张')+note('六组不同的静态场景，每组叠加轻微位移、亮度变化，按每秒一张加速回放十分钟。不能代替街区实测一小时。')}
  const scenes=source=>{
   const seq=source.events.filter(x=>x.n===n)
   return counter(seq.filter(x=>x.ref===x.hit).length,seq.length)+' 组'
  }
  const seq=()=>line('连续图符合预期',scenes(online)+' / '+scenes(offline))+
   note('依次为本站复现与离线版。同一组照片只记一次事件。连续图为小样本自测。')
  const measures=(name,model)=>{
   const a=model.per[n]
   return '<b>'+name+'</b>'+group(stat(counter(a.correct,a.positive),'正例检出'),stat(counter(a.fp,a.negative),'正常误报'),stat(a.max+' 毫秒','单张最慢'))+
     (a.arm?note('其中 '+a.arm+' 张只定位到手持物附近，需放大核对。'):'')
  }
  const positions=()=>{
   const p=ev.positions
   const total=a=>counter(a.reduce((sum,v)=>sum+v,0),48)
   return h3('多人标注 · 48 张')+
    line('手机站首轮',total(p.first))+line('手机站复测',total(p.web))+
    line('本站复现',total(p.site))+line('离线复测',total(p.kit))+
    note('同一组多人合成图，按整张画面核对标注类别和所在位置。少标、多标或位置不符都算未通过。包括倒地、持刀、遮面、大件和正常动作，未按单项拆分。')
  }
  const groups17=()=>{
   const change=([a,b,n])=>counter(a,n)+' → '+counter(b,n)
   const {site,kit,web}=ev.groups17
   return h3('多人同框 · 首测与复测')+
    line('四人 · 手机站',change(web.four))+line('六人 · 手机站',change(web.six))+
    line('四人 · 本站复现',change(site.four))+line('四人 · 离线',change(kit.four))+
    line('六人 · 本站复现',change(site.six))+line('六人 · 离线',change(kit.six))+
    note('同图调整后再测。手机站从原网址分析合成图，本站复现在测试电脑运行同一程序。漏标、多标或位置不符算整张未通过。长物待核只表示定位到手持物，不能确认是刀。')+
    h3('多人同框 · 一秒内返回')+
    line('首测含传输',speed(ev.perf.initial.total))+line('复测含传输',speed(ev.perf.groups.total))+
    line('服务器计算',speed(ev.perf.groups.cpu))+
    note('同一批 24 张，画面同时查多类线索并开启遮面。复测中有 '+ev.perf.groups.weak+' 张包含长物待核。受设备、服务器负载和网络影响，未保证每张一秒内返回。')
  }
  const varied=()=>h3('取景复测 · 14 个场景')+
   line('本站复现',counter(...ev.variations.site)+' 次')+line('离线复测',counter(...ev.variations.kit)+' 次')+
   note('同一批合成图分别模拟 5 种取景，含倾斜、变暗和轻微模糊。整张类别与位置都要相符。尚未用实体手机翻拍。')
  const compact=r=>{const [a,b,c]=r.t;return pct(c,a)+' / '+pct(c,b)}
  const counts=(a,b)=>['dense','far','occluded'].map(g=>{
   const xa=a.people.filter(x=>x.g===g),xb=b.people.filter(x=>x.g===g)
   return line(titles[g]+' · '+xa.length+' 张',pass(xa)+' 张 / '+pass(xb)+' 张')
  }).join('')
  const source=()=>note('本轮选用 COCO 2017 验证集。先锁定 93 张未用过的图，再用基线和已校准版盲测。后续调整后同图复测，未改公开标注。原图不随包分发。')
  let body=''
  if(n===1){
   body=h3('人数复测 · 67 张')+
    group(stat(counter(s.hit,67),'本站误差达标'),stat(counter(k.hit,67),'离线误差达标'))+
    note('单张误差为人数差的绝对值除以标注人数。10% 以内达标。下方左列为本站复现，右列为离线版。')+
    counts(s,k)+line('平均绝对百分比误差',s.map+'% / '+k.map+'%')+
    line('原版盲测',os.hit+' 张 / '+ok.hit+' 张')+line('校准版盲测',fs.hit+' 张 / '+fk.hit+' 张')+
    line('本站一秒内',speed(s.time))+line('离线一秒内',speed(k.time))+source()+when()+live(ev.perf.single)+detail(s,k)+
    h3('街景复测 · 65 张')+line('有人员标注',counter(...ss.count)+' 张 / '+counter(...sk.count)+' 张')+
    line('零标注报零人',counter(...ss.none)+' 张 / '+counter(...sk.none)+' 张')+
    note('使用另一组公开街景图。零人照片单列，避免用零作分母。')+
    larger()+line('有人员标注 · 本站',counter(...trial.site.count)+' 张达标')+
    line('有人员标注 · 离线',counter(...trial.kit.count)+' 张达标')+
    line('零标注报零人',counter(...trial.site.none)+' 张 / '+counter(...trial.kit.none)+' 张')+
    line('平均绝对百分比误差',trial.site.mape+'% / '+trial.kit.mape+'%')+
    line('本站一秒内',speed(trial.site.time))+line('离线一秒内',speed(trial.kit.time))+
    note('图片来自 COCO 2017 验证集。耗时含本机综合识别，未含公网上传。未取整误差不超过 10% 才记达标。')+
    h3('上批复测 · 32 张')+group(stat(counter(site.hit,32),'本站误差达标'),stat(counter(kit.hit,32),'离线误差达标'))+
    line('首次盲测',ev.srv.hit+' 张 / '+ev.kit.hit+' 张')+counts(site,kit)+
    line('平均绝对百分比误差',site.map+'% / '+kit.map+'%')+line('本站一秒内',speed(site.time))+line('离线一秒内',speed(kit.time))+blank()+detail(site,kit)
  }else if(n===2){
   body=h3('人车复测 · 26 张')+note('人员含骑行者。同类框重合比例至少一半，一一配对。找回率用正确数除以标注数，框命中率用正确数除以检出数。原题未指定 85% 用哪一项。')+
    '<b>本站复现</b>'+score(s)+line('一秒内',speed(s.roadTime))+'<b>离线版</b>'+score(k)+line('一秒内',speed(k.roadTime))+
    line('本站校准版盲测',compact(fs))+line('离线校准版盲测',compact(fk))+
    note('以上两行依次为找回率、框命中率。这批只有两个非机动车标注，样本太少，不能代表实际道路。')+source()+when()+detail(s,k)+
    h3('街景复测 · 65 张')+line('本站复现',compact(ss))+line('离线版',compact(sk))+note('另一组街景图，依次为找回率、框命中率。')+
    larger()+'<b>本站复现</b>'+score(trial.site)+'<b>离线版</b>'+score(trial.kit)+
    note('同类目标按相同规则一一核对。这里统计全部 469 张，含无人的交通图。')+
    h3('上批复测 · 24 张')+line('本站首测',compact(ev.srv))+line('离线首测',compact(ev.kit))+
    '<b>本站复现</b>'+score(site)+line('一秒内',speed(site.roadTime))+'<b>离线版</b>'+score(kit)+line('一秒内',speed(kit.roadTime))+
    note('有些车后的人和远处小车没有独立标注。额外框照原规则计入，不能只报找回率。')+blank()+when()+detail(site,kit)+seq()+hour()
  }else if([3,4,6,8].includes(n)){
   body=h3('综合识别 · 合成图复测')+measures('本站复现',online)+measures('离线版',offline)+
    note('以上照片用于调试和回归，统计单张候选，不推算真实街景准确率。')+when()+
    ([3,4].includes(n)?seq():'')+
    note(({3:'短序列把阈值设为 2 秒。默认 10 秒另用间隔 4 秒的样例检查，第四张在第 12 秒触发。',4:'完整序列核对前后各 5 张及触发图。短序列缺图时标记证据不足。',6:'对照包含雨伞、自拍杆、面包、折扇等。疑似持刀只提示复核，未确认物品性质。',8:'合成对照包含普通口罩、帽子和游玩装扮。业务页默认关闭，遮面提示另看停留时长。'})[n])+positions()+groups17()+varied()+
    h3('公开图误提示排查')+
    line('本站候选画面',trial.site.cues+' → '+trial.siteAgain.cues+' 张')+
    line('离线候选画面',trial.kit.cues+' → '+trial.kitAgain.cues+' 张')+
    note('另一批 469 张公开图开启遮面测试。上面合并统计倒地、冲突、长刃和遮面大件，按有提示的图片去重。人工复查后同图复测，原数据集没有这些动作的标准答案，不能据此计算准确率。')
  }else if(n===5)body=h3('综合识别 · 合成图复测')+seq()+hour()
  else if(n===7)body=h3('合成图 · 黄色行李箱')+
   line('本站复现',online.retr+' / 4 · '+online.dt+' 毫秒')+line('离线版',offline.retr+' / 4 · '+offline.dt+' 毫秒')+
   note('图库已建好索引。找回数包含起始图，四个点位各一张。')
  else if(n===9)body=h3('综合识别 · 固定十问')+line('本站复现',online.ranks+' / 10')+line('离线版',offline.ranks+' / 10')+note('对 55 张合成图片重新识别，再核对前五结果。与导师未知提问分开统计。')
  else if(n===10)body=h3('综合识别 · 复核流程')+note('当班工单、合成演练分开计数。点标注保留当时截图，在值班中心核对和处理，处置记录进入交接日报。')
  if([2,4,6].includes(n))body+=live(ev.perf.shared)
  return '<section class="proof16">'+body+'</section>'+([1,2,3,4,6,8].includes(n)?h3('历史自测'):'')
 }
