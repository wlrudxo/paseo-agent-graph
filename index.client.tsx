import { QuestionBadge, startWaiting } from './client/waiting-header';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { getPaseoClient, useSettings, useRpc, type AgentRef, type PluginClientContext, type PluginWorkspacePanelProps } from '@getpaseo/plugin/client';
import {graphSettings} from './shared/settings';
import {ui, displayDefaults} from './shared/profile.js';
import { archiveNode } from './shared/actions';
import { createHostDirectory } from './client/metadata';
import { runningColor } from './client/colors';
import { mount } from './client/web';
import { classificationGroups } from './client/presentation.js';

function Graph(view: PluginWorkspacePanelProps & {directory: ReturnType<typeof createHostDirectory>; waiting: ReadonlyMap<string,string>; openQuestions: () => void}) {
  const listed = useSyncExternalStore(view.directory.subscribe, view.directory.snapshot);
  const invokeArchive = useRpc(archiveNode);
  const archiveAction = useRef(invokeArchive); archiveAction.current = invokeArchive;
  const container = useRef<View>(null);
  const graph = useRef<ReturnType<typeof mount>>(undefined);
  const stored = useSettings(graphSettings);
  type Display = ReturnType<typeof graphSettings.schema.parse>;
  const [draft,setDraft] = useState<Display | null>(null);
  const baseRevision = useRef<string | null>(null);
  const display = draft ?? (stored.status === 'ready' ? stored.values : displayDefaults);
  const [hoveredGroup, setHoveredGroup] = useState<string | null>(null);
  const [detail, setDetail] = useState<{name:string;status:string;model:string|null;workspace:string;updated:string}|null>(null);
  const currentRows = () => listed.map(row => ({...row,waiting:view.waiting.has(row.ref.id)}));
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
      await Promise.all([view.directory.refresh(),stored.reload()]);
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
  useEffect(() => { graph.current?.update(currentRows()); }, [view.host.id, listed, view.waiting]);
  useEffect(() => { graph.current?.highlight(hoveredGroup === null ? null : groups.find(g => g.id === hoveredGroup)?.ids || []); }, [hoveredGroup, view.host.id, colors, listed, display]);
  const questionBadge = <QuestionBadge count={view.waiting.size} onPress={() => {
    const first = view.waiting.keys().next().value;
    if (first && view.waiting.size === 1 && view.navigation) {
      view.navigation.openAgent({agentId:first,serverId:view.host.id});
    } else {
      view.openQuestions();
    }
  }}/>;
  if (Platform.OS !== 'web') return <ScrollView>{questionBadge}{visibleRows.map(row =>
    <Pressable key={row.id} onPress={() => view.navigation?.openAgent({agentId:row.ref.id,serverId:row.ref.hostId})}>
      <Text style={{color:colors.foreground,padding:9}}>{row.waiting && "❗ "}{row.name}</Text>
    </Pressable>)}</ScrollView>;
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
  </View>;
}

export default function contribute(client: PluginClientContext) {
  const waiting = startWaiting(client);
  const hosts = new Map<string,ReturnType<typeof createHostDirectory>>();
  function directory(hostId: string) {
    let store = hosts.get(hostId);
    if (!store) {
      store = createHostDirectory(getPaseoClient(hostId),hostId);
      hosts.set(hostId,store);
    }
    return store;
  }
  const remove = client.addWorkspacePanel({id:'graph',title:ui.graph,icon:'GitBranch',locations:['explorer'],Component: props => <Graph key={props.host.id} {...props} directory={directory(props.host.id)} waiting={waiting.useWaiting()} openQuestions={waiting.openQuestions}/>});
  return () => { waiting.stop(); return remove(); };
}
