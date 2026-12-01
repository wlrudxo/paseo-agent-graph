import { QuestionBadge, startWaiting } from './client/waiting-header';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { getPaseoClient, useSettings, useRpc, useAgents, useAgent, type AgentRef, type PluginClientContext, type PluginWorkspacePanelProps } from '@getpaseo/plugin/client';
import {graphSettings} from './shared/settings';
import {ui, displayDefaults} from './shared/profile.js';
import { archiveNode } from './shared/actions';
import { watchMetadata, applyMetadata, type AgentMetadata } from './client/metadata';
import { runningColor } from './client/colors';
import { mount, isGraphVisible } from './client/web';
import { classificationGroups } from './client/presentation.js';

type GraphRow = {
  id: string; ref: AgentRef; parent?: string; name: string; status: string;
  provider: string; model: string | null; workspace: string; updated: string; attention: boolean; reason: string | null;
};

function Observation({ reference, publish }: {
  reference: AgentRef; publish: (key: string, row?: GraphRow) => void;
}) {
  const agent = useAgent(reference, a => ({
    title:a.title, id:a.id, parent:a.parentAgent?.key, status:a.status, provider:a.provider, model:a.model,
    cwd:a.cwd, lastActivityAt:a.lastActivityAt, requiresAttention:a.requiresAttention, attentionReason:a.attentionReason,
  }));
  useLayoutEffect(() => {
    if (!agent) return;
    publish(reference.key, {
      id: reference.key, ref: reference, parent: agent.parent,
      name: agent.title || agent.id, status: agent.status, provider: agent.provider, model: agent.model,
      workspace: agent.cwd, updated: agent.lastActivityAt,
      attention: agent.requiresAttention, reason: agent.attentionReason,
    });
  }, [agent, reference, publish]);
  useLayoutEffect(() => () => publish(reference.key), [reference, publish]);
  return null;
}

function NativeRow({ reference, view, waiting }: { reference: AgentRef; view: PluginWorkspacePanelProps; waiting: boolean }) {
  const agent = useAgent(reference);
  return agent && <Pressable onPress={() => view.navigation?.openAgent({agentId:reference.id,serverId:reference.hostId})}>
    <Text style={{color:view.theme.colors.foreground,padding:9}}>{waiting && "❗ "}{agent.title || agent.id}</Text>
  </Pressable>;
}

function Graph(view: PluginWorkspacePanelProps & {waiting: ReadonlyMap<string,string>; openQuestions: () => void}) {
  // SDK 0.16.2 exposes the panel host, but no app-local host flag.
  const refs = useAgents({ hosts: [view.host.id] });
  const invokeArchive = useRpc(archiveNode);
  const archiveAction = useRef(invokeArchive); archiveAction.current = invokeArchive;
  const container = useRef<View>(null);
  const graph = useRef<ReturnType<typeof mount>>(undefined);
  const rows = useRef(new Map<string, GraphRow>());
  const [revision, update] = useState(0);
  const stored = useSettings(graphSettings);
  type Display = ReturnType<typeof graphSettings.schema.parse>;
  const [draft,setDraft] = useState<Display | null>(null);
  const baseRevision = useRef<string | null>(null);
  const display = draft ?? (stored.status === 'ready' ? stored.values : displayDefaults);
  const watcher = useRef<ReturnType<typeof watchMetadata>>(undefined);
  const [listed,setListed] = useState<Map<string,GraphRow> | null>(null);
  const [metadata, setMetadata] = useState<Map<string, AgentMetadata>>(new Map());
  useEffect(() => {
    setMetadata(new Map());
    const subscription = watchMetadata(getPaseoClient(view.host.id), view.host.id, (id, value) => setMetadata(previous => {
      if (previous.get(id)?.title === value.title && previous.get(id)?.parent === value.parent && previous.get(id)?.removed === value.removed) return previous;
      const next = new Map(previous); next.set(id, value); return next;
    }), {visible: () => isGraphVisible(container.current), snapshot: agents => {
      const next = new Map<string,GraphRow>();
      for (const a of agents) {
        if (a.background) continue;
        const key = JSON.stringify([view.host.id,a.id]);
        next.set(key,{id:key,ref:{kind:'agent',key,hostId:view.host.id,id:a.id},
          name:a.title || a.id, provider:a.provider, model:a.model ?? null, status:a.status,
          updated:a.updatedAt, workspace:a.cwd, attention:!!a.requiresAttention, reason:a.attentionReason ?? null});
      }
      setListed(next);
    }});
    watcher.current = subscription;
    return subscription;
  }, [view.host.id]);
  const [hoveredGroup, setHoveredGroup] = useState<string | null>(null);
  const [detail, setDetail] = useState<{name:string;status:string;model:string|null;workspace:string;updated:string}|null>(null);
  const publish = useCallback((id: string, row?: GraphRow) => {
    if (row) rows.current.set(id, row);
    else rows.current.delete(id);
    update(n => n + 1);
  }, []);
  const currentRows = () => [...new Map([...(listed ?? []),...rows.current]).values()].filter(row => row.ref.hostId === view.host.id && !metadata.get(row.ref.id)?.removed)
    .map(row => ({...applyMetadata(row, metadata),waiting:view.waiting.has(row.ref.id)}));
  const visibleRows = currentRows();
  const groups = classificationGroups(visibleRows,display);
  const {colors} = view.theme;
  const navigation = useRef(view.navigation);
  navigation.current = view.navigation;
  const actions = {
    edit(values: Display) {
      if (stored.status === 'ready') baseRevision.current ??= stored.revision;
      setDraft(values);
    },
    async save() {
      if (stored.status !== 'ready') return false;
      const parsed = graphSettings.schema.safeParse(display);
      if (!parsed.success) return false;
      const ok = await stored.save(parsed.data,baseRevision.current ?? stored.revision);
      if (ok) { baseRevision.current = null; setDraft(current=>current===draft ? null : current); }
      return ok;
    },
    async refresh() {
      await Promise.all([watcher.current?.refresh(),stored.reload()]);
      baseRevision.current = null;
    }
  };
  const callbacks = useRef(actions);
  callbacks.current = actions;
  useEffect(() => {
    if (!container.current || Platform.OS !== 'web') return;
    graph.current = mount(container.current, (ref: AgentRef) => navigation.current?.openAgent({agentId:ref.id,serverId:ref.hostId}), setDetail, colors, (input: Parameters<typeof invokeArchive>[0]) => archiveAction.current(input), {
      edit:(values: Display)=>callbacks.current.edit(values),
      save:()=>callbacks.current.save(), refresh:()=>callbacks.current.refresh(),
    });
    graph.current?.configure(display);
    graph.current?.update(currentRows());
    return () => { graph.current?.dispose(); graph.current = undefined; };
  }, [colors, view.host.id]);
  useEffect(() => { graph.current?.configure(display); }, [display]);
  useEffect(() => { graph.current?.update(currentRows()); }, [revision, view.host.id, metadata, listed, view.waiting]);
  useEffect(() => { graph.current?.highlight(hoveredGroup === null ? null : groups.find(g => g.id === hoveredGroup)?.ids || []); }, [hoveredGroup, revision, view.host.id, colors, metadata, listed, display]);
  const questionBadge = <QuestionBadge count={view.waiting.size} onPress={() => {
    const first = view.waiting.keys().next().value;
    if (first && view.waiting.size === 1 && view.navigation) {
      view.navigation.openAgent({agentId:first,serverId:view.host.id});
    } else {
      view.openQuestions();
    }
  }}/>;
  if (Platform.OS !== 'web') return <ScrollView>{questionBadge}{refs.map(ref =>
    <NativeRow key={ref.key} reference={ref} view={view} waiting={view.waiting.has(ref.id)}/>)}</ScrollView>;
  return <View style={{flex:1,minHeight:160,backgroundColor:colors.surface0}}>
    <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6,paddingHorizontal:12,paddingVertical:8,borderBottomWidth:1,borderBottomColor:colors.border}}>
      {questionBadge}
      <Text style={{color:colors.foreground,fontSize:13,fontWeight:'600'}}>{ui.graph}</Text>
      <Text style={{color:colors.foregroundMuted,backgroundColor:colors.surface1,borderRadius:5,paddingHorizontal:6,paddingVertical:3,fontSize:11}}>{ui.agentCount(visibleRows.length)}</Text>
      {['role', 'status'].map(kind => <View key={kind} style={{flexDirection:'row',alignItems:'center',gap:3,borderLeftWidth:1,borderLeftColor:colors.border,paddingLeft:6}}>
        {groups.filter(group => group.kind === kind).map(group => {
          const runTone = runningColor(colors.surface0);
          const chipColor = hoveredGroup === group.id ? colors.foreground
            : !group.ids.length ? colors.foregroundMuted
            : group.id === 'running' ? runTone
            : group.id === 'unread' ? (runTone === '#268ae0' ? '#16A34A' : '#34D399') : colors.foregroundMuted;
          const emphasized = hoveredGroup === group.id || (group.ids.length > 0 && (group.id === 'running' || group.id === 'unread'));
          return <Pressable key={group.id}
            onHoverIn={() => setHoveredGroup(group.id)} onHoverOut={() => setHoveredGroup(null)}
            accessibilityLabel={ui.groupCount(group.label,group.ids.length)}
            style={{paddingHorizontal:5,paddingVertical:3,borderRadius:5,opacity:group.ids.length ? 1 : .4,backgroundColor:hoveredGroup===group.id ? colors.surface2 : 'transparent'}}>
            <Text style={{fontSize:11,color:chipColor,fontWeight:emphasized ? '600' : '400'}}>{group.label} {group.ids.length}</Text>
          </Pressable>;
        })}
      </View>)}
    </View>
    <View ref={container} style={{flex:1,minHeight:100,overflow:'hidden'}}/>
    {detail && <View pointerEvents="none" style={{position:'absolute',bottom:12,left:12,right:12,maxWidth:390,padding:10,gap:5,borderRadius:8,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface1}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
        <Text numberOfLines={1} style={{flex:1,fontSize:13,fontWeight:'600',color:colors.foreground}}>{detail.name}</Text>
        <Text style={{fontSize:11,color:colors.foregroundMuted,backgroundColor:colors.surface2,paddingHorizontal:6,paddingVertical:3,borderRadius:5}}>{detail.status}</Text>
      </View>
      <Text numberOfLines={1} style={{fontSize:12,color:colors.foregroundMuted}}>{detail.model || ui.unknownModel} · {detail.workspace.split(/[\\/]/).filter(Boolean).pop()} · {detail.updated}</Text>
    </View>}
    {refs.map(ref => <Observation key={ref.key} reference={ref} publish={publish}/>)}
  </View>;
}

export default function contribute(client: PluginClientContext) {
  const waiting = startWaiting(client);
  const remove = client.addWorkspacePanel({id:'graph',title:ui.graph,icon:'GitBranch',locations:['explorer'],Component: props => <Graph key={props.host.id} {...props} waiting={waiting.useWaiting()} openQuestions={waiting.openQuestions}/>});
  return () => { waiting.stop(); return remove(); };
}
