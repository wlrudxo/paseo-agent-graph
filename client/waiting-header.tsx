import {ui} from '../shared/profile.js';
import {useLayoutEffect, useSyncExternalStore} from 'react';
import {Pressable, ScrollView, Text} from 'react-native';
import type {PluginClientContext, PluginScreenProps} from '@getpaseo/plugin/client';
import {watchWaiting} from './waiting';
import {questionRed} from './colors';

const questionIcon = {svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="4" fill="${questionRed}"/><path d="M8 3.5v5M8 11.7v.2" fill="none" stroke="white" stroke-width="2.4" stroke-linecap="round"/></svg>`};

export function QuestionBadge({count,onPress}: {count:number; onPress:()=>void}) {
  if (!count) return null;
  return <Pressable accessibilityRole="button" accessibilityLabel={ui.openQuestions(count)} onPress={onPress}
    style={{alignSelf:'flex-start',borderRadius:6,paddingHorizontal:12,paddingVertical:4,backgroundColor:questionRed}}>
    <Text style={{color:'white',fontSize:14,fontWeight:'700'}}>{ui.questions(count)}</Text>
  </Pressable>;
}

export function startWaiting(client: PluginClientContext) {
  let waiting = new Map<string,string>();
  const listeners = new Set<() => void>();
  const subscribe = (notify: () => void) => { listeners.add(notify); return () => {listeners.delete(notify)} };
  const useWaiting = () => useSyncExternalStore(subscribe, () => waiting);
  const buttons = new Map<string,ReturnType<typeof client.addHeaderButton>>();
  let workspaceIds = new Map<string,string>();
  let immediateTarget: string | undefined;
  function openQuestions() {
    immediateTarget = waiting.size === 1 ? waiting.keys().next().value : undefined;
    client.openScreen({screenId:'questions',params:immediateTarget ? {agentId:immediateTarget} : {}});
  }
  function Screen(view: PluginScreenProps) {
    const rows = useWaiting();
    useLayoutEffect(() => {
      const id = view.params.agentId;
      if (id && immediateTarget === id) {
        immediateTarget = undefined;
        if (rows.has(id)) view.navigation?.openAgent({agentId:id,serverId:view.host.id});
      }
    },[view.params.agentId, view.navigation, view.host.id, rows]);
    return <ScrollView>{rows.size === 0 && <Text style={{padding:12,color:view.theme.colors.foregroundMuted}}>{ui.noWaiting}</Text>}
      {[...rows].map(([id,title]) => <Pressable key={id} accessibilityRole="button" onPress={() => view.navigation?.openAgent({agentId:id,serverId:view.host.id})}>
        <Text style={{padding:12,color:view.theme.colors.foreground}}>{title}</Text>
      </Pressable>)}</ScrollView>;
  }
  const removeScreen = client.addScreen({id:'questions',title:ui.waitingTitle,Component:Screen});
  function syncButtons(countChanged: boolean) {
    const label = ui.questions(waiting.size);
    const title = ui.waitingCount(waiting.size);
    for (const [id,button] of buttons) if (!waiting.size || !workspaceIds.has(id)) {
      button.remove();
      buttons.delete(id);
    }
    if (!waiting.size) return;
    for (const workspaceId of workspaceIds.keys()) {
      const button = buttons.get(workspaceId);
      if (!button) buttons.set(workspaceId,client.addHeaderButton({id:'questions',workspaceId,button:{
        title,label,icon:questionIcon,behavior:{kind:'action',onPress:openQuestions},
      }}));
      else if (countChanged) button.update({title,label});
    }
  }
  const stop = watchWaiting(client.paseo,next => {
    const countChanged = next.size !== waiting.size;
    waiting = next;
    listeners.forEach(notify => notify());
    syncButtons(countChanged);
  },next => {
    workspaceIds = next;
    syncButtons(false);
  });
  return {useWaiting,openQuestions,stop() {
    stop();
    for (const button of buttons.values()) button.remove();
    void removeScreen();
  }};
}
