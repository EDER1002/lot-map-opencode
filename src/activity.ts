import type { Board, Entry, StationId, Status, MemoryProvider } from './types'
import { classify } from './engine/classify'
import { memoryTool, memoryCode, memoryCommand, memoryPath, memorySettings, MEMORY_LABELS } from './memory'
import type { MemoryOptions } from './memory'
import { setupFrom } from './engine/setup'

type Obj = Record<string, unknown>
const obj = (x: unknown): Obj => x && typeof x === 'object' ? x as Obj : {}
const id = (x: unknown): string => typeof x === 'string' && /^[\w.:-]{1,180}$/.test(x) ? x : ''
const setup = setupFrom({ coreName: 'OPENCODE' })
const empty = (): Board => ({ entries: [], counts: {}, faults: {} })
const builtins: Record<string, StationId> = {read:'files',write:'files',edit:'files',multiedit:'files',apply_patch:'files',grep:'files',glob:'files',ls:'files',lsp:'files',bash:'shell',shell:'shell',webfetch:'web',websearch:'web',codesearch:'web',execute:'web',task:'agents',agent:'agents',skill:'skills',skill_search:'skills',question:'you',todowrite:'you',todoread:'you',plan_enter:'you',plan_exit:'you'}
const routes: [RegExp, StationId, string][] = [
  [/^(?:mcp__)?(?:firefox[-_]playwright|playwright|scrapling|browser[-_]use|omni[-_]browser)(?:[_.:-]|$)/i,'browser','Navegador MCP'],
  [/^(?:mcp__)?(?:omni[-_]swarm|swarm)(?:[_.:-]|$)/i,'agents','Omni Swarm'],
  [/^(?:mcp__)?(?:sec[-_]analyzer)(?:[_.:-]|$)/i,'hooks','Sec Analyzer'],
  [/^(?:mcp__)?(?:hardware[-_]bridge|vscode[-_]runner)(?:[_.:-]|$)/i,'shell','Herramienta local'],
  [/^(?:mcp__)?neon(?:[_.:-]|$)/i,'web','Neon'],
]
// Never retain arbitrary names, tool arguments, outputs, prompts, paths or error text.
export function toolStation(name: unknown, input?: unknown, settings=memorySettings()): {station: StationId; label: string; provider?: MemoryProvider} {
  const n = id(name).toLowerCase()
  const memory=(provider:MemoryProvider)=>({station:'memory' as const,label:MEMORY_LABELS[provider],provider})
  if (Object.hasOwn(builtins,n)) {
    let station = builtins[n]!
    if(n==='execute'){const provider=memoryCode(obj(input).code,settings);if(provider)return memory(provider)}
    if (n === 'bash' || n === 'shell') {
      const command = obj(input).command
      if (typeof command === 'string') {const provider=memoryCommand(command);if(provider)return memory(provider);station = classify('Bash',{command:command.slice(0,8000)},setup).station}
    }
    if(station==='files'){const provider=memoryPath(obj(input),settings);if(provider)return memory(provider)}
    return {station,label:n}
  }
  const provider=memoryTool(n,settings);if(provider)return memory(provider)
  for (const [re, station, label] of routes) if (re.test(n)) return {station,label}
  return {station:'web',label:'Herramienta externa'}
}
const cap = (entries: Entry[]) => {
  const active = entries.filter(e=>e.status==='run').slice(-80)
  const done = entries.filter(e=>e.status!=='run').slice(-80)
  return [...active,...done].sort((a,b)=>a.startedAt-b.startedAt)
}
const number = (x:unknown) => typeof x === 'number' && Number.isFinite(x) && x>=0 ? x : undefined
const TRACKED = new Set(['session.inbox.delivered','session.execution.started','session.execution.succeeded','session.execution.failed','session.execution.interrupted','session.step.started','session.step.ended','session.step.failed','session.tool.input.started','session.tool.called','session.tool.success','session.tool.failed','session.skill.activated','session.compaction.started','session.compaction.ended','session.compaction.failed','permission.asked','permission.replied','session.deleted'])
export class Activity {
  private sessions = new Map<string,Board>()
  private seen = new Map<string, true>()
  private serial = 0
  private names = new Map<string, ReturnType<typeof toolStation>>()
  private settings: ReturnType<typeof memorySettings>
  constructor(options:MemoryOptions={}){this.settings=memorySettings(options)}
  revision=0
  get(session:string):Board {return this.sessions.get(session) ?? empty()}
  private set(session:string, board:Board) {
    this.sessions.delete(session); this.sessions.set(session,board)
    while(this.sessions.size>64) this.sessions.delete(this.sessions.keys().next().value!)
    this.revision++
  }
  private start(s:string,k:string,station:StationId,label:string,at:number,status:Status='run',mark?:Entry['mark'],provider?:MemoryProvider) {
    const b=this.get(s); if(b.entries.some(e=>e.id===k)) return
    const e:Entry={id:k,station,label,from:'core',startedAt:at,status,...(status==='run'?{}:{endedAt:at}),...(mark?{mark}:{}),...(provider?{provider}:{})}
    this.set(s,{...b,entries:cap([...b.entries,e]),memoryCounts:provider?{...b.memoryCounts,[provider]:(b.memoryCounts?.[provider]??0)+1}:b.memoryCounts,counts:{...b.counts,[station]:(b.counts[station]??0)+1},faults:status==='err'||status==='block'?{...b.faults,[station]:(b.faults?.[station]??0)+1}:b.faults})
  }
  private finish(s:string,k:string,status:Status,at:number) {
    const b=this.get(s);const e=b.entries.find(e=>e.id===k && e.status==='run');if(!e)return
    this.set(s,{...b,entries:b.entries.map(x=>x===e?{...x,status,endedAt:Math.max(at,x.startedAt)}:x),faults:status==='err'||status==='block'?{...b.faults,[e.station]:(b.faults?.[e.station]??0)+1}:b.faults})
  }
  private settle(s:string,status:Status,at:number) {for(const e of this.get(s).entries) if(e.status==='run') this.finish(s,e.id,status,at)}
  ingest(raw:unknown, now=Date.now()) {
    const outer=obj(raw), event=obj(outer.details ?? outer.event ?? raw), d=obj(event.data ?? event.properties)
    const t=event.type, s=id(d.sessionID ?? event.sessionID), eventID=id(event.id)
    if(typeof t!=='string'||!s||!TRACKED.has(t)) return false
    if(eventID){if(this.seen.has(eventID))return false;this.seen.set(eventID,true);if(this.seen.size>4096)this.seen.delete(this.seen.keys().next().value!)}
    const before=this.revision, at=number(event.created)??now, call=id(d.id ?? d.callID), msg=id(d.assistantMessageID), toolKey=call?`tool:${msg}:${call}`:'', stepKey=`step:${msg}`, unique=`event:${eventID||++this.serial}`
    const b=this.get(s)
    switch(t){
      case 'session.inbox.delivered': this.set(s,{...b,faults:{}});this.start(s,unique,'you','Mensaje nuevo',at,'ok');break
      case 'session.execution.started': this.set(s,{...b,faults:{},executing:true});break
      case 'session.step.started': {
        const m=obj(d.model), name=id(m.modelID??m.id??d.model); const prev=this.get(s)
        if(!prev.executing||(name&&name!==prev.model)){this.set(s,{...prev,executing:true,...(name&&name!==prev.model?{model:name,switchedAt:prev.model?at:undefined}:{})})}
        // A message can contain several steps: close the previous before opening a new occurrence.
        this.start(s,`${stepKey}:${unique}`,'model','Paso del modelo',at);break
      }
      case 'session.step.ended':case 'session.step.failed': {
        const e=[...b.entries].reverse().find(x=>x.id.startsWith(stepKey+':')&&x.status==='run');if(e)this.finish(s,e.id,t.endsWith('failed')?'err':'ok',at);break
      }
      case 'session.tool.input.started': if(toolKey){const name=id(d.name??d.tool); if(name){this.names.set(s+toolKey,toolStation(name,undefined,this.settings));if(this.names.size>1024)this.names.delete(this.names.keys().next().value!)} }break
      case 'session.tool.called': if(toolKey){const saved=this.names.get(s+toolKey);const x=saved?(Object.hasOwn(builtins,saved.label)?toolStation(saved.label,d.input,this.settings):saved):toolStation(d.name??d.tool,d.input,this.settings);this.start(s,toolKey,x.station,x.label,at,'run',undefined,x.provider)}break
      case 'session.tool.success':case 'session.tool.failed': if(toolKey){if(!b.entries.some(e=>e.id===toolKey)){const x=this.names.get(s+toolKey)??toolStation(d.name??d.tool,d.input,this.settings);this.start(s,toolKey,x.station,x.label,at,'run',undefined,x.provider)}this.finish(s,toolKey,t.endsWith('failed')?'err':'ok',at);this.names.delete(s+toolKey)}break
      case 'session.skill.activated':this.start(s,unique,'skills','Skill activada',at,'ok');break
      case 'session.compaction.started':this.start(s,'compact:'+unique,'model','Compactando contexto',at);break
      case 'session.compaction.ended':case 'session.compaction.failed':{const e=[...b.entries].reverse().find(x=>x.id.startsWith('compact:')&&x.status==='run');if(e)this.finish(s,e.id,t.endsWith('failed')?'err':'ok',at);break}
      case 'permission.asked':if(call)this.start(s,'permission:'+call,'hooks','Permiso solicitado',at);break
      case 'permission.replied':if(call)this.finish(s,'permission:'+call,d.reply==='reject'?'block':'ok',at);break
      case 'session.execution.succeeded':this.set(s,{...b,executing:false});this.settle(s,'ok',at);this.start(s,unique,'you','Respuesta lista',at,'ok','done');break
      case 'session.execution.failed':this.set(s,{...b,executing:false});this.settle(s,'err',at);this.start(s,unique,'model','Ejecución fallida',at,'err');break
      case 'session.execution.interrupted':this.set(s,{...b,executing:false});this.settle(s,'block',at);this.start(s,unique,'you','Turno interrumpido',at,'ok');break
      case 'session.deleted':this.sessions.delete(s);this.revision++;break
    }
    return this.revision!==before
  }
  family(root:string, children:readonly string[]):Board {
    const b=this.get(root), counts={...b.counts},faults={...b.faults},entries=[...b.entries],agents:string[]=[], memoryCounts={...b.memoryCounts};let executing=!!b.executing
    for(const [i,s] of [...new Set(children)].filter(s=>s!==root).slice(0,32).entries()){
      const child=this.get(s), agentId=`agent-${i+1}`
      if(child.executing||child.entries.some(e=>e.status==='run'))agents.push(agentId)
      executing ||= !!child.executing
      for(const [k,v] of Object.entries(child.memoryCounts??{})){const key=k as MemoryProvider;memoryCounts[key]=(memoryCounts[key]??0)+(v??0)}
      for(const [k,v] of Object.entries(child.counts)) {const key=k as StationId;counts[key]=(counts[key]??0)+(v??0)}
      for(const [k,v] of Object.entries(child.faults??{})) {const key=k as StationId;faults[key]=(faults[key]??0)+(v??0)}
      entries.push(...child.entries.map(e=>({...e,id:agentId+':'+e.id,from:'agents' as const,agentId})))
    }
    return {...b,counts,faults,entries:cap(entries),agents,memoryCounts,executing}
  }
  clear(){this.sessions.clear();this.seen.clear();this.names.clear();this.revision++}
}
