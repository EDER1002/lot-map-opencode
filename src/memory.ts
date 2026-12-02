import type { MemoryProvider } from './types'
export const MEMORY_LABELS: Record<MemoryProvider,string> = {graphify:'Graphify',obsidian:'Obsidian',openviking:'OpenViking',memory:'Memoria MCP',rag:'RAG',custom:'Memoria personalizada'}
const names: [RegExp,MemoryProvider][] = [
  [/^graphify(?:[_.:-]|$)/i,'graphify'],
  [/^obsidian(?:[_.:-]|$)/i,'obsidian'],
  [/^open[-_]?viking(?:[_.:-]|$)/i,'openviking'],
  [/^memory(?:[_.:-]|$)/i,'memory'],
  [/^(?:rag|knowledge[-_]base)(?:[_.:-]|$)/i,'rag'],
]
export type MemoryOptions = {memoryPaths?:unknown; memoryToolPrefixes?:unknown}
export function memorySettings(options:MemoryOptions={}) {
  const paths = Array.isArray(options.memoryPaths) ? options.memoryPaths.slice(0,32).filter((p):p is string=>typeof p==='string'&&p.startsWith('/')&&p.length<=1024&&!p.split('/').includes('..')).map(p=>p.replace(/\/+$/,'' )).filter(Boolean) : []
  const prefixes = Array.isArray(options.memoryToolPrefixes) ? options.memoryToolPrefixes.slice(0,32).filter((p):p is string=>typeof p==='string'&&/^[\w.-]{1,80}$/.test(p)).map(p=>p.toLowerCase()) : []
  return {paths,prefixes}
}
type Settings=ReturnType<typeof memorySettings>
export function memoryTool(name:string,settings:Settings):MemoryProvider|undefined {
  const n=name.replace(/^mcp__/i,'')
  for(const [re,provider] of names)if(re.test(n))return provider
  if(settings.prefixes.some(p=>n===p||['.','_',':','-'].some(sep=>n.startsWith(p+sep))))return 'custom'
}
// Conservative recognition of direct invocations, including a path to the executable,
// env assignments, and Python -m. No shell execution or filesystem inspection.
export function memoryCommand(command:string):MemoryProvider|undefined {
  const c=command.slice(0,8000).trim().replace(/^(?:env\s+)?(?:[A-Za-z_][\w]*=[^\s]+\s+)*/,'')
  const match=c.match(/^(?:(?:\S*\/)?(?:python(?:3(?:\.\d+)?)?|uv\s+run\s+python)\s+-m\s+|(?:\S*\/)?)(graphify|obsidian|openviking|open-viking|ov)(?=\s|$)/i)
  if(!match)return undefined
  const n=match[1]!.toLowerCase()
  if(n==='ov'||n==='open-viking')return 'openviking'
  return n as MemoryProvider
}
export function memoryPath(input:Record<string,unknown>,settings:Settings):MemoryProvider|undefined {
  for(const key of ['filePath','file_path','path','directory','workdir','dirPath']) {
    const raw=input[key];if(typeof raw!=='string'||raw.length>4096||raw.split('/').includes('..'))continue
    const p=raw.replace(/\/+$/,'')
    if(p.split('/').some(part=>part==='graphify-out'))return 'graphify'
    if(p.split('/').some(part=>part==='.obsidian'))return 'obsidian'
    if(settings.paths.some(root=>p===root||p.startsWith(root+'/')))return 'custom'
  }
}
