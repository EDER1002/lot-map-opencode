const {test}=require('node:test');const assert=require('node:assert/strict');
const {parsePolicy,selectTarget,visibleState,createScopedObserver}=require('../.test-build/scope.js');
const {SNAPSHOT_KEYS}=require('../.test-build/observer.js');
const policy={version:1,enabled:true,database:'/db/memory.sqlite',workspace:'default',projects:['/repo/a','/repo/b']};
const A={sessionID:'A',directory:'/repo/a'},B={sessionID:'B',directory:'/repo/b'};
const raw=(n=1)=>JSON.stringify(Object.fromEntries([['state','ok'],...SNAPSHOT_KEYS.map(k=>[k,k==='observations'?n:0]) ]));
const settle=()=>new Promise(r=>setImmediate(r));
test('persistent policy opt-in is strict and bounded',()=>{
 assert.deepEqual(parsePolicy(JSON.stringify(policy)),policy);
 for(const x of [{...policy,enabled:false},{...policy,version:2},{...policy,projects:['/']},{...policy,projects:['/repo/../a']},{...policy,projects:['/repo/a','/repo/a']},{...policy,projects:[]},{...policy,database:'db'},{...policy,projects:Array.from({length:33},(_,i)=>'/p'+i)}])assert.equal(parsePolicy(JSON.stringify(x)),undefined);
 assert.equal(parsePolicy('x'.repeat(65537)),undefined);
});
test('visible session uses its own exact authorized directory only',()=>{
 const get=id=>({id,location:{directory:id==='A'?'/repo/a':'/repo/b'}});
 assert.deepEqual(selectTarget(policy,{type:'session',sessionID:'A'},get),A);
 assert.deepEqual(selectTarget(policy,{type:'session',sessionID:'B'},get),B);
 for(const location of [{directory:'/repo/a/sub'},{directory:'/repo/ab'},{directory:'/home/user'},{directory:'/repo/a',remote:true},{directory:'/repo/a',host:'host'}])assert.equal(selectTarget(policy,{type:'session',sessionID:'A'},()=>({location})),undefined);
 assert.equal(selectTarget(policy,{type:'home'},get),undefined);
 assert.equal(selectTarget(policy,{type:'session',sessionID:'A'},()=>({directory:'/repo/a'})),undefined);
 assert.equal(selectTarget(policy,{type:'session',sessionID:'A'},()=>({id:'B',location:{directory:'/repo/a'}})),undefined);
 assert.equal(selectTarget(policy,{type:'session',sessionID:'A'},()=>{throw Error()}),undefined);
});
test('a hidden or switched panel never displays previous scope',()=>{
 const state={target:A,snapshot:JSON.parse(raw()),changes:['x'],pulse:{}};
 assert.equal(visibleState(state,A,'A'),state);
 for(const [t,id] of [[B,'A'],[A,'B'],[undefined,'A']])assert.deepEqual(visibleState(state,t,id),{snapshot:{state:'scope_missing'},changes:[]});
});
test('general mode never reads SQLite; switching clears state and baseline',async()=>{
 let target,clock=0,reads=[],states=[];
 const c=createScopedObserver(()=>target,async t=>{reads.push(t);return raw(t===A?1:999)},s=>states.push(s),()=>clock);
 c.refresh();assert.equal(reads.length,0);target=A;c.refresh();await settle();assert.equal(states.at(-1).snapshot.observations,1);
 target=B;c.refresh();assert.equal(states.at(-1).snapshot.state,'loading');await settle();assert.equal(states.at(-1).snapshot.observations,999);assert.deepEqual(states.at(-1).changes,[]);assert.equal(states.at(-1).pulse,undefined);
 target=undefined;c.refresh();assert.equal(states.at(-1).snapshot.state,'scope_missing');clock=99999;c.refresh();assert.equal(reads.length,2);c.dispose();
});
test('in-flight switch drops stale completion and never overlaps',async()=>{
 let target=A,reads=[],states=[],finish;
 const c=createScopedObserver(()=>target,t=>{reads.push(t);return new Promise(r=>finish=r)},s=>states.push(s),()=>0);
 c.refresh();target=B;c.refresh();assert.equal(states.at(-1).snapshot.state,'loading');assert.deepEqual(reads,[A]);finish(raw(123));await settle();assert.deepEqual(reads,[A,B]);assert.equal(states.at(-1).snapshot.state,'loading');finish(raw(456));await settle();assert.equal(states.at(-1).snapshot.observations,456);assert.deepEqual(states.at(-1).changes,[]);c.dispose();
});
test('A B A switch discards first A result, even when returning to same scope',async()=>{
 let target=A,states=[],resolvers=[];const c=createScopedObserver(()=>target,()=>new Promise(r=>resolvers.push(r)),s=>states.push(s),()=>0);
 c.refresh();target=B;c.refresh();target=A;c.refresh();resolvers[0](raw(123));await settle();assert.equal(resolvers.length,2);assert.equal(states.at(-1).snapshot.state,'loading');resolvers[1](raw(1));await settle();assert.equal(states.at(-1).snapshot.observations,1);c.dispose();
});
test('positive changes in same scope pulse only on scheduled reads; dispose drops pending result',async()=>{
 let now=0,count=1,states=[],finish;const c=createScopedObserver(()=>A,()=>new Promise(r=>finish=r),s=>states.push(s),()=>now);
 c.refresh();finish(raw(count));await settle();const n=states.length;now=14999;c.refresh();assert.equal(states.length,n);now=15000;c.refresh();finish(raw(++count));await settle();assert.equal(states.at(-1).pulse.station,'memory');assert.deepEqual(states.at(-1).changes,['Observaciones +1']);now=30000;c.refresh();c.dispose();const last=states.at(-1);finish(raw(99));await settle();assert.equal(states.at(-1),last);
});
