import type {PluginHandlerContext} from '@getpaseo/plugin/server';
import {ui, protectedId, protectedTitle, protectedMessage, missingTarget} from '../shared/profile.js';

type PaseoApi = PluginHandlerContext['paseo'];
type PaseoAgent = Awaited<ReturnType<PaseoApi['agents']['list']>>['entries'][number]['agent'];
type Mode = 'inspect' | 'single' | 'move' | 'all';
export async function archiveSelection(api: PaseoApi, id: string, mode: Mode, confirmedRunning: boolean,
  reparent: (child: string, parent: string) => Promise<void>) {
  const agents: PaseoAgent[] = [];
  let cursor: string | undefined;
  do {
    const page = await api.agents.list({filter:{includeArchived:false},page:{limit:100,...(cursor ? {cursor} : {})}});
    agents.push(...page.entries.map(e => e.agent)); cursor = page.pageInfo.nextCursor || undefined;
  } while(cursor);
  const target = agents.find(a => a.id === id);
  if (!target) throw new Error(ui.missingSession);
  const matchesTitle = (agent: PaseoAgent) => Boolean(protectedTitle && agent.title === protectedTitle);
  const isProtected = (agent: PaseoAgent) => agent.id === protectedId || matchesTitle(agent);
  const destinations = agents.filter(matchesTitle);
  const destination = destinations.length === 1 ? destinations[0] : agents.find(a => a.id === protectedId);
  const protectedNode = isProtected(target);
  const children = agents.filter(a => a.labels?.['paseo.parent-agent-id'] === id);
  const subtree = new Set<string>();
  const postorder: string[] = [];
  function visit(parent: string) {
    if (subtree.has(parent)) return;
    subtree.add(parent);
    for(const a of agents) if(a.labels?.['paseo.parent-agent-id'] === parent) visit(a.id);
    postorder.push(parent);
  }
  visit(id);
  const running = agents.some(a => subtree.has(a.id) && a.status === 'running');
  const result = {protected:protectedNode,children:children.length,running,removed:[] as string[]};
  if(mode === 'inspect') return result;
  if(protectedNode || (mode === 'all' && agents.some(a => subtree.has(a.id) && isProtected(a)))) throw new Error(protectedMessage);
  if(running && !confirmedRunning) throw new Error(ui.confirmRunning);
  if(children.length && mode === 'single') throw new Error(ui.chooseArchive);
  if(mode === 'move') {
    if(!destination || subtree.has(destination.id)) throw new Error(missingTarget);
    for(const child of children) await reparent(child.id,destination.id);
  }
  for(const agentId of mode === 'all' ? postorder : [id]) {
    await api.agents.ref(agentId).archive();
    result.removed.push(agentId);
  }
  // Directory reads do not restore archived agents, unlike refresh().
  let verifyCursor: string | undefined;
  do {
    const check = await api.agents.list({filter:{includeArchived:false},page:{limit:100,...(verifyCursor ? {cursor:verifyCursor} : {})}});
    if(check.entries.some(e => result.removed.includes(e.agent.id))) throw new Error(ui.archiveFailed);
    verifyCursor = check.pageInfo.nextCursor || undefined;
  } while(verifyCursor);
  return result;
}
