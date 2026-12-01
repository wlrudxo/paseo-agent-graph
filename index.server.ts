import {ui} from './shared/profile.js';
import type { PluginServerContext } from '@getpaseo/plugin/server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {graphSettings} from './shared/settings';
import { archiveNode } from './shared/actions';
import { archiveSelection } from './server/archive';
const exec = promisify(execFile);
export default function contribute(server: PluginServerContext) {
  server.registerSettings(graphSettings);
  server.handle(archiveNode, (input, {paseo}) => archiveSelection(paseo,input.id,input.mode,!!input.confirmedRunning,async(child,parent)=>{
    // IDs come from the daemon; validate before passing the fixed CLI command to cmd.exe.
    if(!/^[0-9a-f-]{36}$/i.test(child) || !/^[0-9a-f-]{36}$/i.test(parent)) throw new Error(ui.invalidId);
    await exec('cmd.exe',['/d','/s','/c',`paseo.cmd agent update ${child} --label paseo.parent-agent-id=${parent} --json`],{windowsHide:true});
  }));
  return () => {};
}
