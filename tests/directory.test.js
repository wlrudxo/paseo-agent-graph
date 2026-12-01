import assert from 'node:assert/strict';
import test from 'node:test';
import {createHostDirectory} from '../client/metadata.ts';

test('workspace panels share host membership and parent changes across pages', async t => {
  const lead = {id:'lead',title:'Lead'};
  const reviewer = {id:'reviewer',labels:{'paseo.parent-agent-id':'lead'}};
  const worker = {id:'worker',status:'closed',labels:{'paseo.parent-agent-id':'reviewer'}};
  let lastPage = [worker];
  let observer, released = 0;
  const api = {agents:{async list({page,subscribe}) {
    if (subscribe) return {subscription:{
      subscribe(value) {observer=value;}, async release() {released++;}
    }};
    const agents = page.cursor ? lastPage : [lead,reviewer,{id:'internal',background:true}];
    return {entries:agents.map(agent=>({agent})),pageInfo:{nextCursor:page.cursor ? null : 'next'}};
  }}};
  const store = createHostDirectory(api,'host');
  let first, second;
  const stopFirst = store.subscribe(()=>{first=store.snapshot();});
  t.after(stopFirst);
  await store.refresh();
  const stopSecond = store.subscribe(()=>{second=store.snapshot();});
  t.after(stopSecond);
  second=store.snapshot();
  assert.strictEqual(first,second);
  assert.deepEqual(first.map(row=>row.ref.id),['lead','reviewer','worker']);
  assert.equal(first[2].parent,first[1].id);
  function change(agent) {
    observer.update({type:'agent_update',payload:{kind:'upsert',agent}});
    assert.strictEqual(first,second);
  }
  change({...worker,labels:{}});
  assert.equal(second[2].parent,undefined);
  change({...worker,labels:{'paseo.parent-agent-id':'lead','paseo.parent-server-id':'remote'}});
  assert.equal(first[2].parent,JSON.stringify(['remote','lead']));
  // A newer removal must survive an older in-flight list response.
  const refresh = store.refresh();
  observer.update({type:'agent_update',payload:{kind:'remove',agentId:'worker'}});
  await refresh;
  assert.equal(first.length,2);
  lastPage=[worker];
  await store.refresh();
  assert.strictEqual(first,second);
  assert.equal(second[2].parent,second[1].id);
  lastPage=[];
  await store.refresh();
  assert.equal(second.length,2);
  stopFirst(); assert.equal(released,0);
  stopSecond(); assert.equal(released,1);
});

test('late subscription release and quiet closed-agent changes', async () => {
  const {watchDirectory} = await import('../client/metadata.ts');
  const late = Promise.withResolvers();
  let releases = 0;
  const abandoned = watchDirectory({agents:{list:()=>late.promise}},()=>assert.fail('published after stop'));
  abandoned.stop();
  late.resolve({subscription:{release:async()=>{releases++;}}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(releases,1);

  let pages=0;
  const refreshed=Promise.withResolvers();
  const api={agents:{async list({subscribe}) {
    if (subscribe) return {subscription:{subscribe(){},async release(){}}};
    pages++;
    return {entries:[{agent:{id:'closed',labels:pages===1 ? {} : {'paseo.parent-agent-id':'lead'}}}],pageInfo:{}};
  }}};
  const live=watchDirectory(api,rows=>{
    if (rows[0].labels['paseo.parent-agent-id']==='lead') refreshed.resolve();
  },5);
  try { await refreshed.promise; } finally {live.stop();}
});
