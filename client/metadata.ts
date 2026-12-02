import type {getPaseoClient, AgentRef} from '@getpaseo/plugin/client';

export type PaseoApi = ReturnType<typeof getPaseoClient>;
export type PaseoAgent = Awaited<ReturnType<PaseoApi['agents']['list']>>['entries'][number]['agent'];

export function graphRow(agent: PaseoAgent, hostId: string) {
  const key = JSON.stringify([hostId, agent.id]);
  const ref: AgentRef = {kind:'agent', key, hostId, id:agent.id};
  const parentId = agent.labels?.['paseo.parent-agent-id']?.trim();
  const parentHost = agent.labels?.['paseo.parent-server-id']?.trim() || hostId;
  return {
    id:key, ref, parent:parentId ? JSON.stringify([parentHost,parentId]) : undefined,
    role:agent.labels?.role, name:agent.title || agent.id, provider:agent.provider, model:agent.model ?? null,
    status:agent.status, updated:agent.updatedAt, workspace:agent.cwd,
    attention:!!agent.requiresAttention, reason:agent.attentionReason ?? null,
  };
}

// An initial list, a reconnect and a manual refresh all replace the entire directory.
// Replay changes received during pagination before publishing the completed snapshot.
export function watchDirectory(api: PaseoApi, publish: (agents: PaseoAgent[]) => void, refreshMs = 5000) {
  const filter = {includeArchived:false};
  let rows = new Map<string,PaseoAgent>();
  let pendingChanges: Map<string,PaseoAgent | undefined> | undefined;
  let active = true;
  let loading: Promise<void> | undefined;
  let release: (() => Promise<void>) | undefined;
  function apply(map: typeof rows, id: string, agent?: PaseoAgent) {
    if (!agent || agent.archivedAt || agent.background) map.delete(id);
    else map.set(id,agent);
  }
  async function read() {
    const changes = new Map<string,PaseoAgent | undefined>();
    pendingChanges = changes;
    try {
      const next = new Map<string,PaseoAgent>();
      let cursor: string | undefined;
      do {
        const page = await api.agents.list({filter,page:{limit:100,cursor}});
        if (!active) return;
        for (const {agent} of page.entries) apply(next,agent.id,agent);
        cursor = page.pageInfo.nextCursor ?? undefined;
      } while (cursor);
      for (const [id,agent] of changes) apply(next,id,agent);
      rows = next;
      publish([...rows.values()]);
    } finally { pendingChanges = undefined; }
  }
  function refresh() {
    return loading ??= read().finally(() => { loading = undefined; });
  }
  const poll = () => {if (active) void refresh().catch(error => console.warn('agent-graph directory',error));};
  async function subscribe() {
    const {subscription} = await api.agents.list({filter,page:{limit:100},subscribe:{}});
    if (!active) {await subscription.release(); return;}
    release = () => subscription.release();
    subscription.subscribe({
      snapshot:poll,
      update(event) {
        if (!active || event.type !== 'agent_update') return;
        const change = event.payload;
        const agent = change.kind === 'remove' ? undefined : change.agent;
        const id = change.kind === 'remove' ? change.agentId : change.agent.id;
        pendingChanges?.set(id,agent);
        apply(rows,id,agent);
        publish([...rows.values()]);
      },
      error: error => console.warn('agent-graph subscription',error),
    });
  }
  void subscribe().catch(error => console.warn('agent-graph subscription',error));
  poll();
  const timer = setInterval(poll,refreshMs);
  return {refresh,stop() {active=false; clearInterval(timer); void release?.().catch(console.warn);}};
}

export function createHostDirectory(api: PaseoApi, hostId: string) {
  let rows: ReturnType<typeof graphRow>[] = [];
  let watcher: ReturnType<typeof watchDirectory> | undefined;
  const listeners = new Set<() => void>();
  return {
    snapshot: () => rows,
    refresh: () => watcher?.refresh(),
    subscribe(listener: () => void) {
      listeners.add(listener);
      watcher ??= watchDirectory(api,agents => {
        rows = agents.map(agent => graphRow(agent,hostId));
        listeners.forEach(notify => notify());
      });
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {watcher?.stop(); watcher=undefined; rows=[];}
      };
    },
  };
}
