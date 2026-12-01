# paseo-agent-graph

![Paseo workspace with the conversation beside a customized agent graph](assets/workspace.png)

*Example workspace recreated with sample data, English labels and a custom color profile.*

Open **관계도** in the workspace explorer to see the agents on the selected host. Edges connect parents to children. The graph sizes nodes by connection count. Drag a node to adjust the layout, or hover to see its title and highlight its neighbors. A rotating arc marks a running session and a small green dot marks an unread result. The panel and its controls use Korean labels.

![Graph with sample agents](assets/graph.png)

## Install

Enable trusted plugins on the target Paseo daemon (Paseo 0.16.2 or later). Install Agent Graph from GitHub:

```sh
paseo plugin add git:wlrudxo/paseo-agent-graph
paseo plugin ls agent-graph
```

The desktop/web panel draws the interactive graph. Native mobile clients show a list. Right-click a desktop node to open the conversation, copy its ID, or archive it. Archiving a running session can interrupt it. Archiving a subtree can affect multiple agents. Pending permission requests appear in the panel and workspace header.

## Customize a local installation

For a customizable installation, clone this repository and install the local checkout with `paseo plugin install ./paseo-agent-graph`.

The default profile uses neutral colors and classifies nodes by whether they have children. To adjust labels or colors in a local checkout, keep the default exports in `shared/profile.js` and override individual functions. For example:

```js
export * from './default-profile.js';

export function smartLabel(title) {
  return title.split(' | ')[0];
}

export function fills(company, gradientPrefix, light) {
  return light ? ['#64748B', '#E2E8F0'] : ['#94A3B8', '#475569'];
}
```

Reload the local plugin with `paseo plugin reload agent-graph`. The default profile also defines role groups, model styling, gradients and optional archive protection. A configured relocation destination enables moving children before archive. That optional action needs a Windows daemon and the Paseo CLI on its default local host.

## Data and development

The panel reads agent and workspace metadata from the connected Paseo host, including titles, relationships, model, working directory, activity and pending permissions. It stores layout and force controls in local browser storage. Archive actions use the daemon. The plugin has no external service or account requirement.

For development, run `npm ci` and `npm run typecheck`. The force simulation is included in the repository. Third-party notices are in `client/vendor/`.
