import assert from 'node:assert/strict';
import test from 'node:test';
import {classificationGroups} from '../client/presentation.js';
import {displayDefaults} from '../shared/default-profile.js';

const rows = [
  ['a', 'Orchestrator Lead'],
  ['b', 'Design Lead'],
  ['c', 'Design'],
  ['d', 'Draft', 'c'],
  ['e', 'Former Orchestrator'],
].map(([id,name,parent]) => ({id,name,parent,status:'idle'}));

function roles(settings) {
  return classificationGroups(rows, settings).filter(g => g.kind === 'role')
    .map(g => [g.label, g.ids]);
}

test('prefix takes precedence, delegates match a fragment or children, others are tasks', () => {
  assert.deepEqual(roles(displayDefaults), [
    ['Orchestrator',['a']], ['Lead',['b','c']], ['Worker',['d','e']],
  ]);
});

test('custom names and empty title rules still classify by children', () => {
  const custom = {...displayDefaults, featured:'Chair', branch:'Editor', leaf:'Author', prefix:'', word:''};
  assert.deepEqual(roles(custom), [
    ['Chair',[]], ['Editor',['c']], ['Author',['a','b','d','e']],
  ]);
});
