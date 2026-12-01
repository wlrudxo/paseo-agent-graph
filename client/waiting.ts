import type {PaseoAgent, PaseoApi} from './metadata';

function subscribeAgents(api: PaseoApi) {
  return api.agents.list({filter:{includeArchived:false},page:{limit:100},subscribe:{}});
}

type AgentSubscription = Awaited<ReturnType<typeof subscribeAgents>>['subscription'];
type AgentObserver = Parameters<AgentSubscription['subscribe']>[0];
type SessionOutboundMessage = Parameters<AgentObserver['update']>[0];
type DirectorySubscription<T> = {
  subscribe(observer: Omit<AgentObserver, 'snapshot'> & {snapshot(page: T): void}): () => void;
  release(): Promise<void>;
};

type Change = readonly [string, string | undefined];
type Page<T> = {entries: T[]; pageInfo: {nextCursor: string | null}};

// The SDK replays a fresh first page on reconnect. Keep live changes newer than
// any outstanding continuation pages, including removals.
function observe<T>(
  open: () => Promise<{subscription: DirectorySubscription<Page<T>>}>,
  more: (cursor: string) => Promise<Page<T>>,
  entry: (value: T) => Change,
  delta: (event: SessionOutboundMessage) => Change | undefined,
  publish: (rows: Map<string,string>) => void,
) {
  let stopped = false;
  let revision = 0;
  let rows = new Map<string,string>();
  let pending: Change[] | undefined;
  let release: (() => Promise<void>) | undefined;
  let retry: ReturnType<typeof setTimeout>;
  function apply(map: Map<string,string>, [id,value]: Change) {
    if (value === undefined) return map.delete(id);
    if (map.get(id) === value) return false;
    map.set(id,value);
    return true;
  }
  async function start() {
    const generation = ++revision;
    function recover(error: unknown) {
      if (stopped || revision !== generation) return;
      revision++;
      console.warn('agent-graph directory subscription',error);
      void release?.().catch(console.warn);
      release = undefined;
      retry = setTimeout(start,5000);
    }
    try {
      const {subscription} = await open();
      if (stopped || revision !== generation) {await subscription.release(); return}
      release = () => subscription.release();
      subscription.subscribe({
        async snapshot(page) {
          const buffered: Change[] = [];
          pending = buffered;
          const next = new Map<string,string>();
          try {
            for (;;) {
              for (const value of page.entries) apply(next, entry(value));
              const cursor = page.pageInfo.nextCursor;
              if (!cursor) break;
              const extra = await more(cursor);
              if (stopped || revision !== generation || pending !== buffered) return;
              page = {...page,...extra};
            }
            for (const change of buffered) apply(next,change);
            pending = undefined;
            rows = next;
            publish(new Map(rows));
          } catch (error) {recover(error)}
        },
        update(event) {
          if (stopped || revision !== generation) return;
          const change = delta(event);
          if (!change) return;
          pending?.push(change);
          if (apply(rows,change)) publish(new Map(rows));
        },
        error: recover,
      });
    } catch (error) {recover(error)}
  }
  void start();
  return () => {
    stopped = true;
    clearTimeout(retry);
    void release?.().catch(console.warn);
  };
}

export function watchWaiting(api: PaseoApi, publish: (rows: Map<string,string>) => void, workspaces: (rows: Map<string,string>) => void) {
  const filter = {includeArchived:false};
  const agentChange = (agent: PaseoAgent): Change => [
    agent.id, !agent.archivedAt && agent.pendingPermissions.length > 0 ? (agent.title || agent.id) : undefined,
  ];
  const agents = observe(
    () => subscribeAgents(api),
    cursor => api.agents.list({filter,page:{limit:100,cursor}}),
    ({agent}) => agentChange(agent),
    event => {
      if (event.type !== 'agent_update') return;
      const change = event.payload;
      return change.kind === 'remove' ? [change.agentId,undefined] : agentChange(change.agent);
    },publish,
  );
  const spaces = observe(
    () => api.workspaces.list({page:{limit:100},subscribe:{}}),
    cursor => api.workspaces.list({page:{limit:100,cursor}}),
    workspace => [workspace.id,workspace.id],
    event => {
      if (event.type !== 'workspace_update') return;
      const change = event.payload;
      return change.kind === 'remove' ? [change.id,undefined] : [change.workspace.id,change.workspace.id];
    },workspaces,
  );
  return () => {agents(); spaces()};
}
