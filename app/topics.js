'use strict';
const offlineCount=!!window.COUNT_ONLY
const papers=[null,
 ['大客流风险识别与预警',100,'圈定区域数人，查看进出、热力图、四级提示和十分钟趋势。'],
 ['车流统计与机动车、非机动车穿行识别',80,'区分行人和车辆，结合连续图检查禁行区与穿行情况。'],
 ['有人晕倒、跌倒识别',80,'现场拍照或换图，核对持续倒地与蹲坐、系鞋带、蹲下拍照。原题要求召回至少 85%，正常动作误报不超过 10%，15 秒内提示。'],
 ['打架斗殴（激烈肢体冲突）识别',80,'查看疑似冲突前后各五张图，按实际图片数量展示。'],
 ['异常聚集识别',60,'查看人数突增和持续围聚，排除正常活动区域。'],
 ['管制刀具类物品识别',80,'放大疑似长刀类物品，供人核对。'],
 ['人与物图片轨迹溯源（跨摄像头）',100,'按物品或衣着找出相似图，按时间查看各点位候选。'],
 ['特殊装束与遮面提示',40,'按时段手动开启，核对持续全脸遮挡及超大包裹。'],
 ['用一句话查抓拍图片',80,'按中文描述查图，按时间与点位筛选、导出。'],
 ['统一预警看板与人工复核闭环',80,'地图、列表与截图联动，记录复核和处置，自动生成交接日报。']
]
let measuring=false
function questionLine(n){
 return btn(pad(n)+' '+named(n),'paper:'+n,'paperLine')
}
function paperList(){
 return units.map(n=>questionLine(n)).join('')
}
function openPaper(n){return Hub.enter(n)}
function examSection(){return ''}
function countAction(){
 if(offlineCount)return ''
 return btn(ic('camera',17)+'拍照数人','countDesk','primary')
}
icons.camera='M3 7h4l1.8-3h6.4L17 7h4v14H3z M8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0'
Object.assign(handlers,{
 topics:()=>Hub.enter(15),
 paper:i=>openPaper(+i),openTopic:i=>Hub.enter(+i),
 countDesk:async()=>{
  pop.close()
  if(!signedIn){
   if(person)await openAccount()
   else{D=fresh();activeName='体验席';locker=null;localMode=false}
   resetUI();signedIn=true;adoptDefaults()
  }
  if(!liveUnit(1))return navigate(1)
  measuring=true;tab=1;focusId=null;drawMode='';reportContext=null
  render();scrollTo(0,0)
 }
})
