import { Plugin } from '@opencode/plugin/tui'
import { createSignal, createMemo, createEffect, onCleanup, For, Show } from 'solid-js'
import { readFileSync, lstatSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { observerLabels, snapshotSections, visualBoard } from './observer'
import { createScopedObserver, parsePolicy, selectTarget, visibleState } from './scope'
import type { ScopedState, Policy } from './scope'
import { Activity } from './activity'
import { MEMORY_LABELS } from './memory'
import type { MemoryProvider } from './types'
import { paintBraille, nextFrameIn } from './engine/braille'
import type { Cells } from './engine/braille'
import { setupFrom, STATIONS } from './engine/setup'
import { foldRows, describeNow } from './engine/feed'
import { formatMs } from './engine/classify'

const PANEL='lot-map.activity'
const color=(n:number)=>'#'+(n&0xffffff).toString(16).padStart(6,'0')
function coloredRows(c:Cells) {
  return Array.from({length:c.rows},(_,r)=>{
    const segments:{text:string;fg:string}[]=[]
    for(let col=0;col<c.columns;col++){
      const i=r*c.columns+col, fg=c.ink[i]===0x01000000?'#ebe6dc':color(c.ink[i]!), text=String.fromCodePoint(c.dots[i]?0x2800+c.dots[i]!:c.glyph[i]!)
      const last=segments.at(-1);if(last?.fg===fg)last.text+=text;else segments.push({text,fg})
    }
    return segments
  })
}
export default Plugin.define({
  id:'lot-map.opencode',
  setup(context){
    const opts=context.options ?? {}
    const activity=new Activity(opts), [revision,setRevision]=createSignal(0)
    // Separate persistent personal opt-in; never edit the host's configuration.
    let policy:Policy|undefined
    let badPolicy=false
    try{
      if(process.env.LOT_MAP_MEMORY_OBSERVER!=='0'){
        const path=join(process.env.XDG_CONFIG_HOME||join(homedir(),'.config'),'opencode','lot-map-memory.json')
        const st=lstatSync(path)
        if(!st.isFile()||st.size>65536||(st.mode&0o077)!==0||(typeof process.getuid==='function'&&st.uid!==process.getuid()))badPolicy=true
        else{policy=parsePolicy(readFileSync(path,'utf8'));badPolicy=!policy}
      }
    }catch(e){if((e as {code?:string}).code!=='ENOENT')badPolicy=true}
    const [scoped,setScoped]=createSignal<ScopedState>({snapshot:{state:'scope_missing'},changes:[]})
    const [routeRevision,setRouteRevision]=createSignal(0)
    const target=()=>{
      try{return selectTarget(policy,context.ui.router.current(),id=>context.data.session.get(id as Parameters<typeof context.data.session.get>[0]))}catch{return undefined}
    }
    const controller=policy?createScopedObserver(target,request=>new Promise<string>((resolve,reject)=>{
      // Re-check canonical identity. Do not follow a replaced directory or DB symlink.
      if(realpathSync(request.directory)!==request.directory||realpathSync(policy!.database)!==policy!.database){reject(new Error('scope'));return}
      const helper=fileURLToPath(new URL('./observer/ai_memory_snapshot.py',import.meta.url))
      const env={LOT_MAP_MEMORY_DB:policy!.database,LOT_MAP_MEMORY_WORKSPACE:policy!.workspace,LOT_MAP_MEMORY_PROJECT:request.directory,LOT_MAP_MEMORY_EXACT:'1',PATH:'/usr/bin:/bin'}
      execFile('/usr/bin/python3',['-I','-B',helper],{env,timeout:2500,maxBuffer:8192},(error,stdout)=>error?reject(error):resolve(stdout))
    }),setScoped):undefined
    // Some V2 builds do not make router.current reactive; a lightweight route check
    // bounds switch latency without issuing SQL or creating a poller per panel.
    const refresh=()=>{controller?.refresh();setRouteRevision(n=>n+1)}
    const scopeTimer=controller?setInterval(refresh,500):undefined
    controller?.refresh()
    const stopObserver=()=>{if(scopeTimer!==undefined)clearInterval(scopeTimer);controller?.dispose()}
    const setup=setupFrom({language:'es',coreName:'OPENCODE',theme:'dark',background:'solid',...opts})
    const logRows=typeof opts.rows==='number'?Math.max(3,Math.min(12,Math.floor(opts.rows))):7
    const stop=context.data.listen(event=>{
      try {if(activity.ingest(event))setRevision(activity.revision)}catch{/* Observer must never affect the host. */}
    })
    const family=(s:string)=>{
      revision()
      let ids:string[]=[]
      if(opts.includeSubagents!==false){try{ids=[...context.data.session.familyIDs(s)]}catch{/* optional */}}
      return activity.family(s,ids)
    }
    function MapView(props:{sessionID:string;width:number;compact?:boolean}){
      const board=createMemo(()=>family(props.sessionID)), [frame,setFrame]=createSignal(Date.now())
      const visible=createMemo(()=>{routeRevision();return visibleState(scoped(),target(),props.sessionID)})
      const snapshot=()=>visible().snapshot
      const changes=()=>visible().changes
      const paintedBoard=createMemo(()=>visualBoard(board(),props.compact?undefined:visible().pulse))
      const width=()=>Math.max(0,Math.min(76,Math.floor(props.width)-2))
      const graphical=()=>!props.compact&&width()>=50
      createEffect(()=>{
        const b=paintedBoard(), now=Date.now();setFrame(now)
        if(!graphical())return
        let stopped=false, timer:ReturnType<typeof setTimeout>|undefined
        const tick=()=>{
          if(stopped)return
          const current=Date.now();setFrame(current)
          const next=nextFrameIn(b,current,setup,current-now)
          if(next!==undefined)timer=setTimeout(tick,Math.max(200,next))
        }
        const next=nextFrameIn(b,now,setup)
        if(next!==undefined)timer=setTimeout(tick,Math.max(200,next))
        onCleanup(()=>{stopped=true;if(timer!==undefined)clearTimeout(timer)})
      })
      const grid=createMemo(()=>graphical()?coloredRows(paintBraille(paintedBoard(),frame(),setup,width(),19)):[])
      const recent=createMemo(()=>foldRows(board().entries,props.compact?3:logRows,true))
      return <box flexDirection="column" gap={0}>
        <text fg="#e1ac6e">LOT MAP · OPENCODE</text>
        <Show when={graphical()} fallback={<box flexDirection="column"><For each={STATIONS}>{station=>{
          const running=()=>board().entries.filter(e=>e.station===station.id&&e.status==='run').length
          const faults=()=>board().faults?.[station.id]??0
          return <text fg={faults()?'#e8654f':running()?'#f0c595':'#9ba1ab'}>{`${running()?'●':'·'} ${setup.t.stations[station.id]} ${board().counts[station.id]??0}${running()?` · ${running()} activos`:''}${faults()?` · !${faults()}`:''}`}</text>
        }}</For></box>}>
          <box flexDirection="column" backgroundColor={setup.theme==='light'?'#f5f2ea':'#0a0c11'}><For each={grid()}>{row=><text wrapMode="none"><For each={row}>{segment=><span fg={segment.fg}>{segment.text}</span>}</For></text>}</For></box>
        </Show>
        <Show when={Object.keys(board().memoryCounts??{}).length>0}>
          <text fg="#9ba1ab">MEMORIA · PROVEEDORES</text>
          <For each={Object.keys(board().memoryCounts??{}) as MemoryProvider[]}>{provider=>{
            const running=()=>board().entries.filter(e=>e.provider===provider&&e.status==='run').length
            return <text fg={running()?'#62c7ba':'#9ba1ab'}>{`${running()?'●':'·'} ${MEMORY_LABELS[provider]} ${board().memoryCounts?.[provider]??0}${running()?` · ${running()} activos`:''}`}</text>
          }}</For>
        </Show>
        <Show when={!props.compact}>
          <text fg="#62c7ba">{visible().target?'AI-MEMORY · PROYECTO AUTORIZADO':'LOT MAP · MODO GENERAL'}</text>
          <text fg="#9ba1ab">{visible().target?'Proyecto de la sesión visible · detección local':badPolicy?'Configuración del observador inválida':policy?'Sin proyecto autorizado identificado':'Observador SQLite desactivado'}</text>
          <Show when={!!visible().target}>
          <text fg="#9ba1ab">Métricas y pulso del proyecto · no de esta sesión</text>
          <For each={changes()}>{line=><text fg="#62c7ba">{`Δ ${line}`}</text>}</For>
          <Show when={snapshot().state==='ok'} fallback={<text fg="#e1ac6e">{(()=>{const s=snapshot();return s.state==='ok'?'':observerLabels[s.state]})()}</text>}>
            <For each={(()=>{const s=snapshot();return s.state==='ok'?snapshotSections(s):[]})()}>{group=><box flexDirection="column" gap={0}>
              <text fg="#e1ac6e">{group.heading}</text>
              <For each={group.rows}>{row=><text fg={row.tone==='warn'?'#e1ac6e':row.tone==='good'?'#62c7ba':'#9ba1ab'}>{row.text}</text>}</For>
            </box>}</For>
          </Show>
          </Show>
        </Show>
        <Show when={props.compact&&!!policy}>
          <text fg="#9ba1ab">{visible().target?(snapshot().state==='ok'?'AI-Memory · proyecto':'AI-Memory · consultando'):'Modo general · sin métricas SQLite'}</text>
        </Show>
        <text fg="#9ba1ab">{board().executing&&!board().entries.some(e=>e.status==='run')?'Turno activo · esperando evento':describeNow(board(),setup.t)}</text>
        <For each={recent()}>{row=><text fg={row.entry.status==='err'||row.entry.status==='block'?'#e8654f':row.entry.status==='run'?'#f0c595':'#9ba1ab'}>{`${row.entry.status==='run'?'●':row.entry.status==='ok'?'·':'×'} ${row.entry.label}${row.times>1?` +${row.times-1}`:''}${row.entry.status==='run'?'':` · ${formatMs(row.tookMs,setup.t)}`}`}</text>}</For>
        <Show when={!board().entries.length}><text fg="#9ba1ab">Esperando actividad nueva.</text></Show>
      </box>
    }
    const open=()=>{
      const route=context.ui.router.current()
      if(route.type!=='session'){context.ui.toast.show({message:'Abre una sesión antes de usar Lot Map.'});return}
      if(context.ui.panel?.open){context.ui.panel.open(PANEL);return}
      context.ui.dialog.show(()=> <MapView sessionID={route.sessionID} width={86}/>)
      context.ui.dialog.set({size:'large',centered:true})
    }
    const removeSidebar=context.ui.slot({append:'sidebar.content',render:({sessionID})=>opts.sidebar===false?null:<MapView sessionID={sessionID} width={28} compact/>})
    // session.panel is available on newer v2 builds. The sidebar and dialog work independently.
    let removePanel:(()=>void)|undefined
    if(context.ui.panel?.open)removePanel=context.ui.slot({append:'session.panel',render:panel=>panel.name===PANEL?<MapView sessionID={panel.sessionID} width={panel.width}/>:null})
    const removeKeys=context.keymap.layer(()=>({mode:'global',commands:[{id:'lot-map.open',title:'Lot Map: mapa de actividad',palette:true,slash:{name:'lot-map'},run:open}]}))
    return ()=>{stopObserver();stop();if(typeof removeSidebar==='function')removeSidebar();if(typeof removePanel==='function')removePanel();if(typeof removeKeys==='function')removeKeys();activity.clear()}
  }
})
