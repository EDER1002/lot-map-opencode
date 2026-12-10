import type { Board, Entry } from './types'
/** Independent project metadata, never merged into session-specific MCP counters. */
export const SNAPSHOT_KEYS = ['sessions','openSessions','observations','summarizedSessions','querySignals','learningRuns','learningClaims','failedClaims','parkedClaims','schedulerInitialized','proposals','undecidedProposals','decidedProposals','appliedProposals','experienceRecorded','embeddingFailures'] as const
export type SnapshotKey = typeof SNAPSHOT_KEYS[number]
export type Snapshot = {state:'ok'} & Record<SnapshotKey,number>
export type ObserverState = Snapshot | {state:'loading'|'disabled'|'busy'|'unavailable'|'incompatible'|'invalid_config'|'scope_missing'|'scope_ambiguous'}
const states = new Set(['busy','unavailable','incompatible','invalid_config','scope_missing','scope_ambiguous'])
export function parseSnapshot(raw:unknown): ObserverState {
  if(typeof raw!=='string'||raw.length>4096)return {state:'incompatible'}
  try {
    const x=JSON.parse(raw)
    if(!x||typeof x!=='object')return {state:'incompatible'}
    if(states.has(x.state))return {state:x.state} as ObserverState
    if(x.state!=='ok')return {state:'incompatible'}
    const result={state:'ok'} as Snapshot
    for(const k of SNAPSHOT_KEYS){if(!Number.isSafeInteger(x[k])||x[k]<0)return {state:'incompatible'};result[k]=x[k]}
    if(result.parkedClaims>result.failedClaims||result.failedClaims>result.learningClaims)return {state:'incompatible'}
    return result
  }catch{return {state:'incompatible'}}
}
export const observerLabels:Record<Exclude<ObserverState['state'],'ok'>,string>={
  loading:'Consultando metadatos…',disabled:'Desactivado',busy:'Lectura ocupada; se reintentará',unavailable:'Fuente no disponible',incompatible:'Esquema incompatible',invalid_config:'Configuración inválida',scope_missing:'Proyecto no identificado',scope_ambiguous:'Proyecto ambiguo',
}
/** Groups intentionally distinguish persisted records from operational health. */
export function snapshotSections(s:Snapshot):{heading:string;rows:{text:string;tone?:'normal'|'warn'|'good'}[]}[]{return [
  {heading:'CAPTURA Y RECUPERACIÓN',rows:[
    {text:`Observaciones: ${s.observations} · sesiones: ${s.sessions}`,tone:'good'},
    {text:`Sin cierre: ${s.openSessions} · con resumen: ${s.summarizedSessions}`},
    {text:`Señales de consulta: ${s.querySignals}`},
  ]},
  {heading:'APRENDIZAJE Y DECISIONES',rows:[
    {text:`Revisiones registradas: ${s.learningRuns} · claims: ${s.learningClaims}`},
    {text:`Apartadas sin revisión: ${s.parkedClaims}`,tone:s.parkedClaims?'warn':'normal'},
    {text:`Otros claims con fallo: ${s.failedClaims-s.parkedClaims}`,tone:s.failedClaims>s.parkedClaims?'warn':'normal'},
    {text:`Propuestas: ${s.proposals} · sin decisión: ${s.undecidedProposals}`},
    {text:`Con decisión: ${s.decidedProposals} · aplicadas: ${s.appliedProposals}`},
  ]},
  {heading:'REGISTROS DEL SISTEMA',rows:[
    {text:`Estado scheduler inicializado: ${s.schedulerInitialized?'sí':'sin registro'}`},
    {text:`Revisión transversal: ${s.experienceRecorded?'registrada':'sin registro'}`},
    {text:`Fallos de embedding registrados: ${s.embeddingFailures}`,tone:s.embeddingFailures?'warn':'normal'},
  ]},
]}
export function snapshotRows(s:Snapshot):string[]{return snapshotSections(s).flatMap(group=>group.rows.map(row=>row.text))}
/** A single decorative inbound pulse for a positive aggregate change. Never enters the session feed or counters. */
export function projectPulse(previous:ObserverState,next:ObserverState,now:number):Entry|undefined{
  if(previous.state!=='ok'||next.state!=='ok')return undefined
  const keys:SnapshotKey[]=['observations','sessions','summarizedSessions','querySignals','learningRuns','proposals','decidedProposals','appliedProposals']
  if(!keys.some(k=>next[k]>previous[k]))return undefined
  return {id:'lot-map-project-snapshot',station:'memory',label:'Cambio agregado del proyecto',from:'inbound',startedAt:now,endedAt:now,status:'ok'}
}
export function visualBoard(board:Board,pulse:Entry|undefined):Board{
  return pulse?{...board,entries:[...board.entries,pulse]}:board
}
/** Poller is bounded, never overlaps, drops stale results on dispose. */
export function createObserver(read:()=>Promise<unknown>, publish:(state:ObserverState)=>void, interval=15000){
  let stopped=false, pending=false, timer:ReturnType<typeof setTimeout>|undefined
  const tick=async()=>{
    if(stopped||pending)return
    pending=true
    try{const raw=await read();if(!stopped)publish(parseSnapshot(raw))}
    catch{if(!stopped)publish({state:'unavailable'})}
    finally{pending=false;if(!stopped)timer=setTimeout(tick,Math.max(15000,interval))}
  }
  void tick()
  return ()=>{stopped=true;if(timer!==undefined)clearTimeout(timer)}
}

const CHANGE_LABELS:Partial<Record<SnapshotKey,string>>={sessions:'Sesiones',observations:'Observaciones',summarizedSessions:'Resúmenes',querySignals:'Señales de consulta',learningRuns:'Registros de aprendizaje',proposals:'Propuestas',decidedProposals:'Decisiones',appliedProposals:'Aplicaciones',parkedClaims:'Apartadas sin revisión',embeddingFailures:'Fallos de embedding'}
/** Differences between consecutive successful reads, not reconstructed events. */
export function snapshotChanges(previous:ObserverState,next:ObserverState):string[]{
  if(previous.state!=='ok'||next.state!=='ok')return []
  return SNAPSHOT_KEYS.flatMap(k=>{const label=CHANGE_LABELS[k],delta=next[k]-previous[k];return label&&delta?[`${label} ${delta>0?'+':''}${delta}`]:[]})
}
