import {parseSnapshot, projectPulse, snapshotChanges} from './observer'
import type {ObserverState} from './observer'
import type {Entry} from './types'

export type Policy={version:1;enabled:true;database:string;workspace:string;projects:readonly string[]}
export type Target={sessionID:string;directory:string}
export type ScopedState={target?:Target; snapshot:ObserverState; changes:string[];pulse?:Entry}
const record=(x:unknown):Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{}
// No normalization, ancestor fallback, remote path guessing or automatic widening.
const absolute=(x:unknown):x is string=>typeof x==='string'&&x.length>1&&x.length<=4096&&x.startsWith('/')&&!x.includes('\0')&&!x.endsWith('/')&&x.split('/').slice(1).every(p=>p!==''&&p!=='.'&&p!=='..')
export function parsePolicy(raw:unknown):Policy|undefined{
  if(typeof raw!=='string'||raw.length>65536)return
  try{
    const x=record(JSON.parse(raw));const projects=x.projects
    if(x.version!==1||x.enabled!==true||!absolute(x.database)||typeof x.workspace!=='string'||!x.workspace.trim()||x.workspace.length>256||!Array.isArray(projects)||projects.length<1||projects.length>32||!projects.every(absolute)||new Set(projects).size!==projects.length)return
    return {version:1,enabled:true,database:x.database,workspace:x.workspace,projects:[...projects]}
  }catch{return}
}
export function selectTarget(policy:Policy|undefined, route:unknown, lookup:(id:string)=>unknown):Target|undefined{
  const r=record(route), id=r.sessionID
  if(!policy||r.type!=='session'||typeof id!=='string'||!/^[\w.:-]{1,180}$/.test(id))return
  try{
    const session=record(lookup(id)), location=record(session.location)
    // Only trust the session's own location; never context.location or process.cwd().
    if(session.id!==undefined&&session.id!==id)return
    if(session.sessionID!==undefined&&session.sessionID!==id)return
    if(location.remote===true||location.remoteID||location.remoteId||location.host||location.hostname||location.serverURL||location.serverUrl)return
    const directory=location.directory
    if(!absolute(directory)||!policy.projects.includes(directory))return
    return {sessionID:id,directory}
  }catch{return}
}
export function sameTarget(a:Target|undefined,b:Target|undefined):boolean{
  return a===undefined?b===undefined:b!==undefined&&a.sessionID===b.sessionID&&a.directory===b.directory
}
export function visibleState(state:ScopedState,target:Target|undefined,viewSessionID:string):ScopedState{
  return target&&target.sessionID===viewSessionID&&sameTarget(state.target,target)?state:{snapshot:{state:'scope_missing'},changes:[]}
}
/** Single bounded polling controller. A switch invalidates the old snapshot before the next read.
 *  Results from earlier generations are dropped, even when A -> B -> A occurs in flight. */
export function createScopedObserver(select:()=>Target|undefined,read:(target:Target)=>Promise<unknown>,publish:(state:ScopedState)=>void,clock=Date.now,interval=15000){
  let target:Target|undefined, generation=0, stopped=false,pending=false,nextAt=0
  let state:ScopedState={snapshot:{state:'scope_missing'},changes:[]}
  function refresh(){
    if(stopped)return
    let current:Target|undefined
    try{current=select()}catch{/* fail closed */}
    if(!sameTarget(target,current)){
      target=current;generation++;nextAt=0
      state={target:current,snapshot:{state:current?'loading':'scope_missing'},changes:[]};publish(state)
    }
    if(!target||pending||clock()<nextAt)return
    const request=target,version=generation;pending=true
    void (async()=>{
      let result:ObserverState
      try{result=parseSnapshot(await read(request))}catch{result={state:'unavailable'}}
      pending=false
      if(stopped)return
      let latest:Target|undefined
      try{latest=select()}catch{/* fail closed */}
      if(version!==generation||!sameTarget(request,latest)){refresh();return}
      const previous=state.snapshot
      state={target:request,snapshot:result,changes:snapshotChanges(previous,result),pulse:projectPulse(previous,result,clock())}
      nextAt=clock()+Math.max(15000,interval);publish(state)
    })()
  }
  return {refresh,dispose:()=>{stopped=true;generation++;target=undefined}}
}
