# paseo-agent-graph

![Paseo workspace with the conversation beside a customized agent graph](assets/workspace.png)

*Example workspace recreated with sample data, English labels and custom provider colors.*

Open **Agent Graph** in the workspace explorer to see the agents on the selected host. Edges connect parents to children. The graph sizes nodes by connection count. Drag a node to adjust the layout, or hover to see its title and highlight its neighbors. A rotating blue arc marks a running session. A blue dot with a white outline marks an unread result and stays 12–18 pixels wide as you zoom. A red exclamation mark on the opposite side flags a pending request. Solid, tinted and hollow nodes indicate tiers within each provider. For example, Astra is solid and Sol is tinted. A hexagon marks the top role and a double ring marks a delegating agent. The default interface is in English.

![Graph with sample agents](assets/graph.png)

## Install

Enable trusted plugins on the target Paseo daemon (Paseo 0.16.2 or later). Install Agent Graph from GitHub:

```sh
paseo plugin add git:wlrudxo/paseo-agent-graph
paseo plugin ls agent-graph
```

The desktop/web panel draws the interactive graph. Native mobile clients show a list. Right-click a desktop node to open the conversation, copy its ID, or archive it. Archiving a running session can interrupt it. Archiving a subtree can affect multiple agents. Pending permission requests appear in the panel and workspace header.

## Graph settings

![Graph settings with role rules and provider colors](assets/settings-public.png)

Open the gear in the graph panel. Expand the layout, role or model color section. The agent’s `role` label takes priority. A `hub` uses Top (Orchestrator), a `lead` uses Delegating (Lead), and other nonempty roles, including `worker`, `advisor` and `guard`, use Task (Worker). Without a role label, an exact title match selects Top, a title containing the configured fragment selects Delegating, and all other titles select Task. Empty rules disable title matching. Turn on provider colors to choose a color for Claude, GPT/Codex, Gemini and other providers.

Panels on the same host share node positions, zoom and pan. Switching workspaces restores the same view. Choose **Use current width ratio** to remember how much of the window the panel occupies. As you drag a divider, a green width indicator shows when you are within half a percentage point of that ratio.

Edits preview immediately. Select **Save** to save them on the selected host. **Restore defaults** previews the installation defaults. **Refresh** fetches the agent list and metadata again. **Rearrange** starts a fresh layout. When a parent changes, the edge updates in place. Adding or removing agents lets the layout settle again.

When updating from 0.2.x, repulsion starts at the new default of 0.8. The slider now applies a weaker force at each step. Adjust it in **Layout** and select **Save** to store a new value. Other saved settings carry over.

A local installation can supply its own defaults in `shared/profile.js`. Archive protection and the optional child relocation target are separate profile options. Relocation requires a Windows daemon with the Paseo CLI.

For customization with an AI coding agent, see [AGENTS.md](AGENTS.md).

## Data and development

The panel reads agent and workspace metadata from the connected Paseo host, including titles, relationships, model, working directory, activity and pending permissions. It stores node positions, camera settings and the reference panel width ratio in local browser storage and saved panel settings on the host. Archive actions use the daemon. The plugin has no external service or account requirement.

For development, run `npm ci`, `npm run typecheck` and `npm test`. The optional headless Chrome checks are `tests/removal.mjs`, `tests/shared-view.mjs` and `tests/unread-dot.mjs`. Run each with Node and pass the module URL of a local Playwright installation as its first argument. The force simulation is included in the repository. Third-party notices are in `client/vendor/`.
