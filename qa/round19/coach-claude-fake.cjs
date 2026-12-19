'use strict'
// 离线测试用的替身：替换官方 SDK 的客户端（保留真错误类型）和注册表读取。不联网。
const path=require('node:path'),cp=require('node:child_process')
const dir=path.resolve(__dirname,'../../coach')
const file=require.resolve('@anthropic-ai/sdk',{paths:[dir]})
const real=require(file)

const registry={key:process.env.FAKE_REGISTRY_KEY||'',proxy:'0x0'}
const realExec=cp.execFileSync
cp.execFileSync=function(cmd,args,opts){
 if(String(cmd).toLowerCase()!=='reg.exe')return realExec.apply(this,arguments)
 const name=args[args.indexOf('/v')+1]
 if(name==='ANTHROPIC_API_KEY'){if(!registry.key)throw Error('not found');return '\r\nHKEY_CURRENT_USER\\Environment\r\n    ANTHROPIC_API_KEY    REG_SZ    '+registry.key+'\r\n'}
 if(name==='ProxyEnable')return '    ProxyEnable    REG_DWORD    '+registry.proxy+'\r\n'
 throw Error('not found')
}

const state={behavior:{},calls:{stream:0,retrieve:0},lastOptions:null,lastParams:null}
class FakeAnthropic{
 constructor(opts){
  state.lastOptions=opts
  this.models={retrieve:async(id,o)=>{state.calls.retrieve++;if(!state.behavior.retrieve)throw Error('no retrieve');return state.behavior.retrieve(id,o)}}
  this.messages={stream:(params,o)=>{
   state.calls.stream++;state.lastParams=params
   const handlers=[]
   return {
    on(ev,fn){if(ev==='streamEvent')handlers.push(fn);return this},
    async finalMessage(){
     if(!state.behavior.stream)throw Error('no stream')
     for(const fn of handlers)fn({type:'message_start'})
     return await state.behavior.stream(params,o)
    }
   }
  }}
 }
}
const fake=Object.create(real)
Object.defineProperty(fake,'Anthropic',{value:FakeAnthropic,enumerable:true})
require.cache[file].exports=fake

const H=new Headers()
const modes={
 ok:{retrieve:async id=>({id}),stream:async()=>({model:'claude-opus-5-5',stop_reason:'end_turn',content:[{type:'text',text:'替身回答：先核对姿态，再看持续时间。'}],usage:{input_tokens:150,output_tokens:800}})},
 nobalance:{retrieve:async()=>{throw new real.BadRequestError(400,{type:'error',error:{type:'invalid_request_error',message:'Your credit balance is too low to access the Anthropic API.'}},'credit',H)}}
}
if(process.env.FAKE_MODE)state.behavior=modes[process.env.FAKE_MODE]||{}

module.exports={
 real,registry,
 set(b){state.behavior=b},
 get calls(){return state.calls},
 get lastOptions(){return state.lastOptions},
 get lastParams(){return state.lastParams}
}
