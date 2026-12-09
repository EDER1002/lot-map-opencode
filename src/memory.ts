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
  const n=name.replace(/^mcp__/i,'').toLowerCase()
  if(n==="ai-memory")return "memory"
  const qualified=n.match(/^tools\.([\w-]+)\.[\w-]+$/)
  if(qualified)return memoryTool(qualified[1]!,settings)
  for(const [re,provider] of names)if(re.test(n))return provider
  if(settings.prefixes.some(p=>n===p||['.','_',':','-'].some(sep=>n.startsWith(p+sep))))return 'custom'
}
const CODE_LIMIT=8000
type CodeToken={kind:'word'|'string'|'punct'|'other';value:string}
const wordStart=(c:string)=>/[A-Za-z_$]/.test(c), wordPart=(c:string)=>/[\w$]/.test(c)
const regexPunctuation=new Set(['(','[','{','=',':',',',';','!','&','|','?','+','-','*','%','^','~','<','>'])
const regexWords=new Set(['return','case','throw','else','do','typeof','instanceof','in','of','yield','await'])
// Tokenize only the small lexical surface needed for tools.<namespace>.<method>(...).
// Strings, templates, comments and regular expressions never become call tokens.
function codeTokens(code:string):CodeToken[]|undefined {
  const tokens:CodeToken[]=[]
  for(let i=0;i<code.length;){
    const c=code[i]!
    if(/\s/.test(c)){i++;continue}
    if(c==='/'&&code[i+1]==='/'){i+=2;while(i<code.length&&code[i]!=='\n')i++;continue}
    if(c==='/'&&code[i+1]==='*'){const end=code.indexOf('*/',i+2);if(end<0)return;i=end+2;continue}
    const prev=tokens.at(-1)
    const regex=prev===undefined||(prev.kind==='punct'&&regexPunctuation.has(prev.value))||(prev.kind==='word'&&regexWords.has(prev.value))
    if(c==='/'&&regex){
      i++;let closed=false,inClass=false
      while(i<code.length){
        if(code[i]==='\\'){i+=2;continue}
        if(code[i]==='\n'||code[i]==='\r')return
        if(code[i]==='[')inClass=true
        else if(code[i]===']')inClass=false
        else if(code[i]==='/'&&!inClass){closed=true;i++;break}
        i++
      }
      if(!closed)return
      while(i<code.length&&wordPart(code[i]!))i++
      tokens.push({kind:'other',value:''});continue
    }
    if(c==='"'||c==="'"){
      const quote=c;let value='',escaped=false;i++
      for(;i<code.length&&code[i]!==quote;i++){
        if(code[i]==='\n'||code[i]==='\r')return
        if(code[i]==='\\'){escaped=true;i++;if(i>=code.length)return;value+=' ';continue}
        value+=code[i]
      }
      if(i>=code.length)return
      i++;tokens.push({kind:'string',value:escaped?'':value});continue
    }
    if(c==='`'){
      i++;let closed=false
      while(i<code.length){if(code[i]==='\\'){i+=2;continue}if(code[i]==='`'){closed=true;i++;break}i++}
      if(!closed)return
      tokens.push({kind:'other',value:''});continue
    }
    if(wordStart(c)){const start=i++;while(i<code.length&&wordPart(code[i]!))i++;tokens.push({kind:'word',value:code.slice(start,i)});continue}
    if(/[0-9]/.test(c)){i++;while(i<code.length&&/[\w.]/.test(code[i]!))i++;tokens.push({kind:'other',value:''});continue}
    tokens.push({kind:'punct',value:c});i++
  }
  return tokens
}
export function memoryCode(code:unknown,settings:Settings):MemoryProvider|undefined {
  if(typeof code!=='string'||code.length>CODE_LIMIT)return
  const tokens=codeTokens(code);if(!tokens)return
  let selected:MemoryProvider|undefined,other=false
  for(let i=0;i<tokens.length;i++){
    const root=tokens[i]!
    if(root.kind!=='word'||root.value!=='tools'||tokens[i-1]?.value==='.')continue
    let j=i+1,namespace=''
    if(tokens[j]?.value==='.'&&tokens[j+1]?.kind==='word'){namespace=tokens[j+1]!.value;j+=2}
    else if(tokens[j]?.value==='['&&tokens[j+1]?.kind==='string'&&tokens[j+2]?.value===']'){namespace=tokens[j+1]!.value;j+=3}
    else continue
    if(tokens[j]?.value==='.'&&tokens[j+1]?.kind==='word')j+=2
    else if(tokens[j]?.value==='['&&tokens[j+1]?.kind==='string'&&tokens[j+2]?.value===']')j+=3
    else continue
    if(tokens[j]?.value!=='(')continue
    const provider=memoryTool(namespace,settings)
    if(!provider){other=true;continue}
    if(selected&&selected!==provider)return
    selected=provider
  }
  return other?undefined:selected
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
