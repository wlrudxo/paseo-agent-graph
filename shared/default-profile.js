// Copy individual exports into profile.js to customize a local installation.
export const protectedId = '';
export const protectedTitle = '';
export const protectedMessage = 'This agent is protected.';
export const moveLabel = 'Move children and archive';
export const missingTarget = 'No eligible destination for the children.';

export function smartLabel(title) {
  const chars = Array.from(title);
  return chars.length > 10 ? chars.slice(0, 9).join('') + '…' : title;
}
export function modelStyle(model, provider) {
  const tokens = (model || '').toLowerCase().split(/[^a-z0-9]+/);
  const tier = tokens.some(token => ['fable', 'neon', 'astra', 'carbon', 'argon'].includes(token)) ? 'flagship'
    : tokens.some(token => ['sonnet', 'haiku', 'luna'].includes(token)) ? 'light' : 'standard';
  return {company: provider || '', tier};
}

export const displayDefaults = {
  featured:'Orchestrator', branch:'Lead', leaf:'Worker', prefix:'Orchestrator', word:'Lead', colored:false,
  claude:'#ba7056', gpt:'#287d79', gemini:'#8069bd', other:'#77828a'
};

export const ui = {
  referenceWidth:'Use current width ratio',
  tiers: {flagship:'Flagship', standard:'Standard', light:'Light'},
  graph: "Agent Graph",
  invalidId: "Invalid session ID.",
  unknownModel: "Unknown model",
  nodeMenu: "Agent menu",
  close: "Close",
  open: "Open conversation",
  copyId: "Copy ID",
  copyFailed: "Could not copy the ID.",
  archive: "Archive",
  archiveAll: "Archive all",
  cancel: "Cancel",
  childTabs: "Archiving can detach open child tabs. Archive all archives every descendant.",
  stopRunning: "Archiving stops running sessions.",
  layout: "Layout",
  center: "Center pull",
  repulsion: "Repulsion",
  link: "Link strength",
  distance: "Link distance",
  roles: "Roles",
  top: "Top",
  delegating: "Delegating",
  task: "Task",
  name: "Name",
  titleRule: "Title rule",
  colors: "Model colors",
  colored: "Use provider colors",
  other: "Other",
  relayout: "Rearrange",
  refresh: "Refresh",
  refreshFailed: "Refresh failed",
  defaults: "Restore defaults",
  save: "Save",
  saved: "Saved",
  saveFailed: "Could not save. Refresh and try again.",
  running: "Running",
  unread: "Unread",
  idle: "Idle",
  closed: "Closed",
  permission: "Awaiting approval",
  error: "Error",
  waiting: "Awaiting reply",
  noWaiting: "No sessions awaiting a reply",
  waitingTitle: "Sessions awaiting a reply",
  fit: "Fit to view",
  settings: "Graph settings",
  graphDescription: "Agent relationships",
  missingSession: "The session is archived or no longer listed.",
  confirmRunning: "Confirm that running sessions can be stopped, then try again.",
  chooseArchive: "This session has children. Choose how to archive them.",
  archiveFailed: "Could not verify that the sessions were archived.",
  weekdays: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  agentCount: n => `${n} ${n === 1 ? 'agent' : 'agents'}`,
  groupCount: (label, n) => `${label} ${n}`,
  questions: n => `Questions ${n}`,
  openQuestions: n => `Open ${n} ${n === 1 ? 'question' : 'questions'}`,
  waitingCount: n => `Sessions awaiting a reply: ${n}`,
  children: n => `Children: ${n}. Children in this workspace are archived together. Children in other workspaces are detached.`,
};
