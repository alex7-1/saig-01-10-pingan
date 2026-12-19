'use strict'
// 暗色样式生成器：读原有亮色 CSS，按“这个颜色用在哪里”换成暗色，输出只在
// html[data-theme=dark] 下生效的覆盖规则。亮色规则一字不改，原功能不受影响。
//
// 换色规则（在 OKLCH 里只动亮度和饱和度，色相不变）：
// - 背景：浅色（白卡片、浅色底、浅色标签）变成深色面，越浅越深；深色/饱和的底（页头蓝、主按钮）基本保留。
// - 文字：深色字变成浅色字；本来就浅的字（写在深色底上的）保留。
// - 边框：浅色细线变成深灰线；很深的线提亮，免得看不见。
// 变量（--ink、--blue 等）按用途分开：用作文字的引用改读 --名字-fg，用作边框的改读 --名字-bd。
// 特殊位置（地图插画、图表、页面底色）另见 app/mode-fix.css，手工调整。
const fs=require('node:fs')

// ---------- 颜色换算 ----------
const NAMED={white:[255,255,255,1],black:[0,0,0,1]}
function parseColor(s){
 s=s.trim()
 if(NAMED[s.toLowerCase()])return NAMED[s.toLowerCase()].slice()
 let m=s.match(/^#([0-9a-f]{3,8})$/i)
 if(m){
  let h=m[1]
  if(h.length===3||h.length===4)h=[...h].map(c=>c+c).join('')
  if(h.length!==6&&h.length!==8)return null
  return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).concat(h.length===8?parseInt(h.slice(6,8),16)/255:1)
 }
 m=s.match(/^rgba?\(([^)]*)\)$/i)
 if(m){
  const p=m[1].split(/[\s,/]+/).filter(Boolean)
  if(p.length<3)return null
  const ch=p.slice(0,3).map(v=>v.endsWith('%')?parseFloat(v)*2.55:parseFloat(v))
  const a=p[3]==null?1:p[3].endsWith('%')?parseFloat(p[3])/100:parseFloat(p[3])
  return ch.concat(a)
 }
 return null
}
const lin=c=>{c/=255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}
const gam=c=>{c=c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;return Math.round(Math.min(1,Math.max(0,c))*255)}
function toOklch([r,g,b]){
 r=lin(r);g=lin(g);b=lin(b)
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b)
 const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b)
 const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
 const L=.2104542553*l+.793617785*m-.0040720468*s
 const A=1.9779984951*l-2.428592205*m+.4505937099*s
 const B=.0259040371*l+.7827717662*m-.808675766*s
 return [L,Math.hypot(A,B),Math.atan2(B,A)]
}
function fromOklch(L,C,H){
 // 超出色域时逐步降低饱和度
 for(let k=0;k<30;k++){
  const A=C*Math.cos(H),B=C*Math.sin(H)
  const l=(L+.3963377774*A+.2158037573*B)**3
  const m=(L-.1055613458*A-.0638541728*B)**3
  const s=(L-.0894841775*A-1.291485548*B)**3
  const rgb=[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]
  if(rgb.every(v=>v>=-.001&&v<=1.001)||C<.002)return rgb.map(gam)
  C*=.9
 }
 return [0,0,0]
}
const hex=([r,g,b],a)=>'#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('')+(a<.999?Math.round(a*255).toString(16).padStart(2,'0'):'')
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))

// 三种用途的换色函数，输入输出都是 [L,C]
// 近乎无色的浅灰、白色换成带一点品牌蓝的深色（色相取页头蓝 #063879）
const TINT_H=-1.79,tint=(C,H,k)=>C<.03?[k,TINT_H]:[C*.55,H]
const ROLE={
 bg(L,C,H,a){
  if(L>=.72)return [clamp(.245+(1-L)*1.0,.23,.56),...tint(C,H,.028)]
  if(a<.35&&L>=.6)return [L,C,H]                   // 很淡的浅色叠层：保留
  return [L*.92,C,H]                               // 深色或饱和的底：基本保留
 },
 fg(L,C,H){
  if(L<=.72)return [clamp(.975-L*.38,.68,.96),Math.min(C,.16),H]
  return [L,C,H]                                   // 本来就是浅色字（在深色底上）
 },
 bd(L,C,H){
  if(L>=.72)return [clamp(.33+(1-L)*.9,.32,.55),...tint(C,H,.03)]
  if(L<.42)return [clamp(.78-L*.5,.55,.78),C,H]    // 很深的线提亮
  return [L,C,H]
 }
}
function mapColor(text,role){
 const c=parseColor(text)
 if(!c)return text
 const [L,C,H]=toOklch(c)
 const [L2,C2,H2]=ROLE[role](L,C,H,c[3])
 return hex(fromOklch(L2,C2,H2),c[3])
}

// ---------- 按用途改写一个属性值 ----------
const SKIP_VARS=/var\(--(glyph|glyph-size|glyph-label|key-rule)\)/
const COLOR_TOKEN=/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|\b(?:white|black)\b|var\(--[\w-]+\)/g
// 只处理和颜色有关的属性；border-radius、outline-offset 这类不碰
function roleOf(prop){
 if(/^--/.test(prop))return 'var'
 if(prop==='color'||prop==='caret-color'||prop==='-webkit-text-fill-color'||prop==='text-decoration-color')return 'fg'
 if(prop==='background'||prop==='background-color'||prop==='background-image')return 'bg'
 if(/^(border(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?|outline(-color)?|column-rule(-color)?|box-shadow)$/.test(prop))return 'bd'
 if(prop==='fill'||prop==='stroke')return 'fg'
 return null
}
// 颜色属性一律成对输出（没换色的原样照抄），这样暗色规则之间的覆盖顺序和亮色完全一样：
// 否则像 button{background:白} 换了色、.brandClick{background:none} 没输出，暗色下前者会反过来盖住后者。
function rewrite(prop,value){
 const role=roleOf(prop)
 if(!role||role==='var')return null
 // 不碰 url(...) 里的内容（遮罩图标里写的 black 只是形状）
 const parts=value.split(/(url\([^)]*\))/)
 let changed=false
 const out=parts.map(p=>{
  if(p.startsWith('url('))return p
  return p.replace(COLOR_TOKEN,t=>{
   if(t.startsWith('var(')){
    if(role==='bg')return t
    // 只改写不带备用值的 var(--名字)；文字和边框改读 --名字-fg / --名字-bd，没定义时退回原变量
    if(SKIP_VARS.test(t))return t
    changed=true
    const name=t.slice(4,-1)
    return `var(${name}-${role},var(${name}))`
   }
   const v=mapColor(t,role)
   if(v!==t)changed=true
   return v
  })
 }).join('')
 return out
}
// 自定义属性：同一个值分成三种用途
function rewriteVar(prop,value){
 const c=parseColor(value.replace(/!important/,'').trim())
 if(!c)return null
 const imp=/!important/.test(value)?'!important':''
 const v=value.replace(/!important/,'').trim()
 const name=prop
 // 名字里带 ink/muted/key 的多半是文字色，带 line/rule/rim/edge 的多半是线
 const main=/ink|muted|text|symbol/.test(name)?'fg':/line|rule|rim|edge/.test(name)?'bd':'bg'
 return [[name,mapColor(v,main)+imp],[name+'-fg',mapColor(v,'fg')+imp],[name+'-bd',mapColor(v,'bd')+imp]]
}

// ---------- 简单的 CSS 解析 ----------
function stripComments(css){return css.replace(/\/\*[\s\S]*?\*\//g,'')}
function parseBlocks(css){
 // 返回 [{sel, body}] 或 [{at, children}]
 const out=[];let i=0
 while(i<css.length){
  const open=css.indexOf('{',i)
  if(open<0)break
  const head=css.slice(i,open).trim()
  // 找到配对的右括号
  let depth=1,j=open+1
  while(j<css.length&&depth){if(css[j]==='{')depth++;else if(css[j]==='}')depth--;j++}
  const inner=css.slice(open+1,j-1)
  if(head.startsWith('@')){
   if(/^@(media|supports)/.test(head))out.push({at:head,children:parseBlocks(inner)})
   // @keyframes、@font-face 等跳过
  }else out.push({sel:head,body:inner})
  i=j
 }
 return out
}
function splitDecls(body){
 const out=[];let depth=0,cur='',q=''
 for(const ch of body){
  if(q){cur+=ch;if(ch===q)q='';continue}
  if(ch==='"'||ch==="'"){q=ch;cur+=ch;continue}
  if(ch==='(')depth++;if(ch===')')depth--
  if(ch===';'&&!depth){out.push(cur);cur='';continue}
  cur+=ch
 }
 if(cur.trim())out.push(cur)
 return out.map(d=>{const k=d.indexOf(':');return k<0?null:[d.slice(0,k).trim(),d.slice(k+1).trim()]}).filter(Boolean)
}
function splitSelectors(sel){
 const out=[];let depth=0,cur=''
 for(const ch of sel){if(ch==='('||ch==='[')depth++;if(ch===')'||ch===']')depth--;if(ch===','&&!depth){out.push(cur);cur='';continue}cur+=ch}
 out.push(cur)
 return out.map(s=>s.trim()).filter(Boolean)
}
const SCOPE='html[data-theme=dark]'
function scoped(sel){
 return splitSelectors(sel).map(s=>{
  if(/^:root\b/.test(s))return s.replace(/^:root/,SCOPE)
  if(/^html\b/.test(s))return s.replace(/^html/,SCOPE)
  return SCOPE+' '+s
 }).join(',')
}
function darkRules(blocks,skip){
 let css=''
 for(const b of blocks){
  if(b.at){const inner=darkRules(b.children,skip);if(inner)css+=b.at+'{'+inner+'}\n';continue}
  if(skip&&skip(b.sel))continue
  const decls=[]
  for(const [prop,value] of splitDecls(b.body)){
   if(/^--/.test(prop)){const vs=rewriteVar(prop,value);if(vs)decls.push(...vs.map(([k,v])=>k+':'+v));continue}
   const v=rewrite(prop.toLowerCase(),value)
   if(v)decls.push(prop+':'+v)
  }
  if(decls.length)css+=scoped(b.sel)+'{'+decls.join(';')+'}\n'
 }
 return css
}
// 生成：sources 是 CSS 文本数组
function makeDark(sources,opts={}){
 const head='/* 暗色模式：由 make-dark.cjs 从亮色样式自动生成，不要手改；手工调整写在 app/mode-fix.css */\n'
 return head+sources.map(s=>darkRules(parseBlocks(stripComments(s.replaceAll('\r\n','\n'))),opts.skip)).join('')
}
module.exports={makeDark,mapColor,parseColor,toOklch}
if(require.main===module){
 const files=process.argv.slice(2)
 process.stdout.write(makeDark(files.map(f=>fs.readFileSync(f,'utf8'))))
}
