const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseSnapshot, SNAPSHOT_KEYS, snapshotRows, createObserver, snapshotChanges, snapshotSections, projectPulse, visualBoard}=require('../.test-build/observer.js');
const raw=()=>Object.fromEntries([['state','ok'],...SNAPSHOT_KEYS.map(k=>[k,2])]);
test('snapshot retains only whitelisted aggregate values',()=>{
 const input={...raw(),private:'SECRET',project:'PRIVATE_PATH'};
 const result=parseSnapshot(JSON.stringify(input));assert.deepEqual(result,raw());
 assert.equal(snapshotRows(result).length,11);assert.ok(!JSON.stringify(result).includes('SECRET'));
});
test('malformed, negative, missing, oversized and unknown values fail closed',()=>{
 for(const v of ['not JSON','null','{}','x'.repeat(4097), JSON.stringify({...raw(),observations:-1}),JSON.stringify({...raw(),observations:'2'}),JSON.stringify({...raw(),observations:1.2}),JSON.stringify({...raw(),observations:undefined}),JSON.stringify({state:'unknown'})])assert.equal(parseSnapshot(v).state,'incompatible');
});
test('expected source errors are represented without text',()=>{
 for(const state of ['busy','unavailable','incompatible','scope_missing','scope_ambiguous','invalid_config'])assert.deepEqual(parseSnapshot(JSON.stringify({state,error:'PRIVATE'})),{state});
});
test('disposed observer ignores in-flight result',async()=>{
 let resolve, published=0;const stop=createObserver(()=>new Promise(r=>resolve=r),()=>published++);stop();resolve(JSON.stringify(raw()));await new Promise(r=>setImmediate(r));assert.equal(published,0);
});
test('observer publishes success and stops without overlapping',async()=>{
 let calls=0;const states=[];const stop=createObserver(async()=>{calls++;return JSON.stringify(raw())},s=>states.push(s));await new Promise(r=>setImmediate(r));stop();assert.equal(calls,1);assert.deepEqual(states,[raw()]);
});
test('observer handles read failure',async()=>{
 let states=[];const stop=createObserver(async()=>{throw new Error('PRIVATE')},s=>states.push(s));await new Promise(r=>setImmediate(r));stop();assert.deepEqual(states,[{state:'unavailable'}]);
});

test('changes only compare two successful snapshots; no historical replay or duplicate increments',()=>{
 const a=raw(), b={...a,observations:3,learningRuns:4,decidedProposals:1};
 assert.deepEqual(snapshotChanges({state:'loading'},a),[]);
 assert.deepEqual(snapshotChanges(a,b),['Observaciones +1','Registros de aprendizaje +2','Decisiones -1']);
 assert.deepEqual(snapshotChanges(b,b),[]);assert.deepEqual(snapshotChanges({state:'busy'},b),[]);
});

test('separates parked claims and transversal review from scheduler initialization',()=>{
 const s={...raw(),learningClaims:13,failedClaims:13,parkedClaims:13,schedulerInitialized:1,experienceRecorded:0};
 const rows=snapshotRows(s);assert.ok(rows.includes('Apartadas sin revisión: 13'));assert.ok(rows.includes('Otros claims con fallo: 0'));assert.ok(rows.includes('Estado scheduler inicializado: sí'));assert.ok(rows.includes('Revisión transversal: sin registro'));
 assert.equal(snapshotSections(s).length,3);
 for(const invalid of [{...s,parkedClaims:14},{...s,failedClaims:14}])assert.equal(parseSnapshot(JSON.stringify(invalid)).state,'incompatible');
});
test('project pulse is bounded, positive only, and never changes session counters or feed',()=>{
 const a=raw(),b={...a,observations:15},now=1234;
 const pulse=projectPulse(a,b,now);assert.equal(pulse.station,'memory');assert.equal(pulse.from,'inbound');assert.equal(pulse.startedAt,now);assert.equal(pulse.status,'ok');
 const board={entries:[],counts:{memory:7},memoryCounts:{memory:3}};const painted=visualBoard(board,pulse);
 assert.equal(painted.entries.length,1);assert.equal(board.entries.length,0);assert.equal(painted.counts.memory,7);assert.equal(painted.memoryCounts.memory,3);
 for(const [p,n] of [[a,a],[b,a],[{state:'loading'},b],[{state:'busy'},b],[a,{state:'unavailable'}]])assert.equal(projectPulse(p,n,now),undefined);
 assert.equal(visualBoard(board,undefined),board);
});
test('aggregate pulse reaches actual braille renderer and obeys reduced motion',()=>{
 const {paintBraille,nextFrameIn}=require('../.test-build/engine/braille.js');
 const {setupFrom}=require('../.test-build/engine/setup.js');
 const now=100000, board={entries:[],counts:{}};const painted=visualBoard(board,projectPulse(raw(),{...raw(),observations:3},now));
 const setup=setupFrom({language:'es',theme:'dark'});
 assert.notDeepEqual(paintBraille(board,now,setup,70,19).ink,paintBraille(painted,now,setup,70,19).ink);
 assert.ok(nextFrameIn(painted,now,setup)>0);assert.equal(nextFrameIn(painted,now+60000,setup),undefined);
 const reduced=setupFrom({language:'es',motion:'reduced'});assert.ok(nextFrameIn(painted,now,reduced)>0);
});
