'use strict'
// 明暗模式（平安街区所有页面共用）
// - 默认跟随系统（prefers-color-scheme）；点页头「暗色/亮色」后记在本机 localStorage 'saig-theme'（light/dark）。
// - 在 <head> 里同步加载，首屏绘制前就在 <html> 上设好 data-theme 和 color-scheme，不闪白。
// - 只换颜色，不碰业务数据；按钮不带 data-act，不进入原有点击分发。
;(()=>{
 const KEY='saig-theme',root=document.documentElement
 const media=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):{matches:false,addEventListener(){}}
 const stored=()=>{try{const v=localStorage.getItem(KEY);return v==='light'||v==='dark'?v:''}catch{return ''}}
 const current=()=>stored()||(media.matches?'dark':'light')
 const moon='<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/>'
 const sun='<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>'
 const face=t=>{
  const next=t==='dark'?'light':'dark'
  return {next,label:next==='dark'?'暗色':'亮色',tip:next==='dark'?'切换到暗色模式':'切换到亮色模式',
   icon:`<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${next==='dark'?moon:sun}</svg>`}
 }
 function paint(b){
  const f=face(root.dataset.theme)
  b.innerHTML=f.icon+'<span>'+f.label+'</span>'
  b.setAttribute('aria-label',f.tip);b.title=f.tip
  b.setAttribute('aria-pressed',root.dataset.theme==='dark'?'true':'false')
 }
 function apply(){
  const t=current()
  if(root.dataset.theme!==t){root.dataset.theme=t;root.style.colorScheme=t}
  for(const b of document.querySelectorAll('[data-mode-toggle]'))paint(b)
  return t
 }
 function set(t){
  try{localStorage.setItem(KEY,t)}catch{}
  apply()
  try{dispatchEvent(new CustomEvent('saig-theme',{detail:t}))}catch{}
 }
 // 供页面模板使用：返回一个按钮的 HTML，cls 沿用所在页头的按钮样式。
 function button(cls='mastBtn'){
  const f=face(current())
  return `<button type="button" class="${cls} modeBtn" data-mode-toggle aria-pressed="${current()==='dark'}" aria-label="${f.tip}" title="${f.tip}">${f.icon}<span>${f.label}</span></button>`
 }
 apply()
 // 写死在页面里的按钮（如联动演练页）等页面读完再画图标和文字
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply,{once:true})
 media.addEventListener?.('change',()=>{if(!stored())apply()})
 addEventListener('storage',e=>{if(e.key===KEY)apply()})
 document.addEventListener('click',e=>{
  const b=e.target.closest?.('[data-mode-toggle]')
  if(!b)return
  e.preventDefault()
  set(root.dataset.theme==='dark'?'light':'dark')
 })
 window.SaigTheme=Object.freeze({get:current,set,button,apply})
})()
