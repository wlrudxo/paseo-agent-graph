import { forceSimulation, forceLink, forceManyBody, forceCollide, forceX, forceY } from './vendor/d3-force.js';

export function configure(simulation, graph, settings) {
  simulation
    .force('link', forceLink(graph.links).id(n => n.agent.id)
      .distance(link => settings.distance * (link.target.neighbors.size === 1 ? .8 : 1.4))
      .strength(settings.link * .18))
    .force('charge', forceManyBody().strength(n => -settings.repulsionV2 * n.baseRadius * 8).distanceMax(220))
    .force('collision', forceCollide(n => n.radius + 10).iterations(3))
    .force('x', forceX(n => n.anchorX).strength(settings.center * .003))
    .force('y', forceY(n => n.anchorY).strength(settings.center * .003));
  return simulation;
}

export function createSimulation(graph, settings) {
  return configure(forceSimulation(graph.nodes).stop().alphaMin(.003).velocityDecay(.3), graph, settings);
}
