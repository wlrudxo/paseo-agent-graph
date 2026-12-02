import assert from 'node:assert/strict';
import test from 'node:test';
import {graphRow} from '../client/metadata.ts';
import {classificationGroups, connectNodes} from '../client/presentation.js';
import {displayDefaults} from '../shared/default-profile.js';

const samples = [
  ['hub', 'Draft', 'hub'],
  ['lead', 'Orchestrator', 'lead'],
  ['worker', 'Orchestrator', 'worker'],
  ['advisor', 'Design Lead', 'advisor'],
  ['guard', 'Orchestrator', 'guard'],
  ['other', 'Design Lead', 'other'],
  ['exact', 'Orchestrator'],
  ['fragment', 'Orchestrator Lead'],
  ['parent', 'Orchestrator address'],
  ['child', 'Draft'],
];
const rows = samples.map(([id, title, role]) => graphRow({
  id, title, status:'idle',
  labels:{role, 'paseo.parent-agent-id':id === 'child' ? 'parent' : undefined},
}, 'host'));

function roles(settings) {
  return classificationGroups(rows, settings).filter(group => group.kind === 'role')
    .map(group => [group.label, group.ids.map(id => JSON.parse(id)[1])]);
}

test('SDK role labels override title rules and delegation preserves worker edges', () => {
  assert.deepEqual(roles(displayDefaults), [
    ['Orchestrator',['hub','exact']], ['Lead',['lead','fragment']],
    ['Worker',['worker','advisor','guard','other','parent','child']],
  ]);
  const nodes = rows.map(agent => ({agent, neighbors:new Set()}));
  const {links} = connectNodes(nodes);
  assert.deepEqual(links.map(({source,target}) => [source.agent.ref.id,target.agent.ref.id]), [['parent','child']]);
  assert.equal(links[0].source.neighbors.size, 1);
});

test('renaming groups and disabling title rules preserves labeled roles', () => {
  const custom = {...displayDefaults, featured:'Chair', branch:'Editor', leaf:'Author', prefix:'', word:''};
  assert.deepEqual(roles(custom), [
    ['Chair',['hub']], ['Editor',['lead']],
    ['Author',['worker','advisor','guard','other','exact','fragment','parent','child']],
  ]);
});
