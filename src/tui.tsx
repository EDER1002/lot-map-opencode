import { Plugin } from '@opencode/plugin/tui'
import { createSignal, createMemo, createEffect, onCleanup, For, Show } from 'solid-js'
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
      const width=()=>Math.max(0,Math.min(76,Math.floor(props.width)-2))
      const graphical=()=>!props.compact&&width()>=50
      createEffect(()=>{
        const b=board(), now=Date.now();setFrame(now)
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
      const grid=createMemo(()=>graphical()?coloredRows(paintBraille(board(),frame(),setup,width(),19)):[])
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
    return ()=>{stop();if(typeof removeSidebar==='function')removeSidebar();if(typeof removePanel==='function')removePanel();if(typeof removeKeys==='function')removeKeys();activity.clear()}
  }
})
