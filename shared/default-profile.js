// Copy individual exports into profile.js to customize a local installation.
export const protectedId = '';
export const protectedTitle = '';
export const protectedMessage = 'This agent is protected.';
export const moveLabel = 'Move children and archive';
export const missingTarget = 'No eligible destination for the children.';
export const roleGroups = [['branch', 'Parent'], ['leaf', 'Agent']];
export function nodeRole(node) {
  return [...node.neighbors].some(other => other.agent.parent === node.agent.id) ? 'branch' : 'leaf';
}
export function smartLabel(title) {
  const chars = Array.from(title);
  return chars.length > 10 ? chars.slice(0, 9).join('') + '…' : title;
}
export function modelStyle(model, provider) {
  return {company: provider || '', tier: 'standard'};
}
export const gradients = [];
export function fills(company, gradientPrefix, light) {
  return light ? ['#77828A', '#D9DEE3'] : ['#99A7B6', '#536272'];
}
