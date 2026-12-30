# Console and administration interface

**English** · [简体中文](../zh-CN/interface.md) · [Documentation](../README.md)

**Current home** · The [monitor](monitor.md) prioritizes source health, alerts and evidence. The orbital view below belongs to the offline replay lab.

Nantianmen shares Egen Swarm’s dark workspace, mint controls, orbital nodes and detail rail. Its [gate emblem](../assets/logo.png) represents a business grant. Follow an event from its source through the scope of that grant to the evidence of an outcome.

![Offline overview with a queue linked to grant G7. The selected event shows an excess and missing enforcement evidence in the rail.](../assets/console.webp)

## Layout

| Region | In Observer today | Guidance for administration views |
| --- | --- | --- |
| Header | Brand, active view, grant scope, language and export | Keep the ordering and active underline. Identify the environment and access level. Emphasize one primary action. |
| Overview | The gate represents the grant. Each node groups a source category and shows its event count. Select a node to filter and select it again to clear. | Reserve the map for relationships. Tie each node to an inspectable object. Lines indicate association. Motion carries no information about risk, traffic or response progress. |
| Workspace | Delivery review hides the map and preserves the filter and selection. Each row shows the decision and availability at that step. | Start policy, approval and configuration views with a list or form. Keep the selected object when switching views. |
| Detail rail | Final grant balance above the selected event’s evidence, original input and unknowns | Distinguish proposals, approvals, actions and receipts. Show target, authority, impact, expiry and recovery for high-impact actions. Follow the [emergency boundaries](emergency.md). |

## Motion and data

The [map](../../src/console/sky.js) draws the nebula, planet and horizon on resize. The decorative [patrol formation](../../src/console/patrol.js) reduces to a single craft on narrow or crowded maps. Its size, speed and heading carry no operational meaning. Drawing the patrol stops in Delivery review or when the page is hidden.

A red path, source warning and boundary marker identify one selected denial. Only records in the report’s `denials` can trigger those signals. Keep the row numbers selectable and the decision and evidence gaps readable with motion paused.

## Shared components

The [theme](../../src/console/theme.css) owns color, type, focus, navigation, buttons, pickers, badges and dialogs. [View styles](../../src/console/style.css) control layout. The [sky renderer](../../src/console/sky.js) draws the background and links. Use system fonts with monospace for identifiers, evidence paths and raw records. New administration views should reference the shared theme.

| Variables | Use |
| --- | --- |
| `--bg`, `--surface`, `--panel`, `--line` | Lighten each layer from backdrop through workspace, panels and separators. |
| `--aqua`, `--cyan` | Active navigation, primary action, keyboard focus and gate illumination. |
| `--azure`, `--violet` | Help distinguish sources alongside their icons and labels. |
| `--amber`, `--red` | Flag unresolved decisions and denials or conflicts respectively. Always label the state in words. |

## Review checklist

1. Generate a standalone page using the [Observer guide](observer.md). Open it offline and verify the artwork, selectors and report export.
2. Select **Queue**. Only rows 03 and 05 should remain. Select 05, then open **Delivery review**. The filter and evidence should stay selected. Open **Grant scope** to verify the allowed recipient.
3. Repeat with a keyboard. Escape closes the dialog. A reduced-motion preference pauses animation on load. All data and actions remain accessible with motion paused.
4. Check both languages at widths from 320 to 1440 pixels. Narrow screens stack the overview, summary, events and evidence. Full identifiers remain available in the detail view.

The current implementation is read-only. The administration column guides future work. Approvals and production response are still unconnected.
