# paseo-agent-graph

![Paseo workspace with the conversation beside a customized agent graph](assets/workspace.png)

*Example workspace recreated with sample data, English labels and custom provider colors.*

Open **Agent Graph** in the workspace explorer to see the agents on the selected host. Edges connect parents to children. The graph sizes nodes by connection count. Drag a node to adjust the layout, or hover to see its title and highlight its neighbors. A rotating arc marks a running session and a small blue dot marks an unread result. Solid, tinted and hollow nodes indicate flagship, mid-range and lightweight models. The top role uses a hexagon. The default interface is in English.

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

Edits preview immediately. Select **Save** to save them on the selected host. **Restore defaults** previews the installation defaults. **Refresh** fetches the agent list and metadata again. **Rearrange** starts a fresh layout.

A local installation can supply its own defaults in `shared/profile.js`. Archive protection and the optional child relocation target are separate profile options. Relocation requires a Windows daemon with the Paseo CLI.

For customization with an AI coding agent, see [AGENTS.md](AGENTS.md).

## Data and development

The panel reads agent and workspace metadata from the connected Paseo host, including titles, relationships, model, working directory, activity and pending permissions. It stores node positions in local browser storage and saved panel settings on the host. Archive actions use the daemon. The plugin has no external service or account requirement.

For development, run `npm ci` and `npm run typecheck`. The force simulation is included in the repository. Third-party notices are in `client/vendor/`.
