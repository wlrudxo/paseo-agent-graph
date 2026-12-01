import type {PluginHandlerContext} from '@getpaseo/plugin/server';
import {protectedId, protectedTitle, protectedMessage, missingTarget} from '../shared/profile.js';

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
  if (!target) throw new Error('세션이 이미 보관됐거나 목록에 없습니다.');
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
  if(running && !confirmedRunning) throw new Error('실행 중 세션이 있습니다. 중단 확인 후 다시 시도하세요.');
  if(children.length && mode === 'single') throw new Error('자식이 있습니다. 보관 방식을 선택하세요.');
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
    if(check.entries.some(e => result.removed.includes(e.agent.id))) throw new Error('보관 결과를 확인하지 못했습니다.');
    verifyCursor = check.pageInfo.nextCursor || undefined;
  } while(verifyCursor);
  return result;
}
