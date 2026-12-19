# Oustians V2 — Design Builder (Figma plugin)

This one-time plugin builds the Oustians V2 design file inside Figma. It's needed because the Figma Starter plan limits how many changes Claude can make through the Figma connector each month. A plugin you run yourself has no such limit.

## Run it (about 2 minutes)

1. Open the **Figma desktop app**. Development plugins can't be imported in the browser.
2. Create a **new, empty design file**, for example "OUSTIANS V2 — COMPLETE PRODUCT DESIGN".
3. Go to Menu → **Plugins → Development → Import plugin from manifest…** and pick
   `Oustians v2/figma-plugin/manifest.json`.
4. Go to Menu → **Plugins → Development → Oustians V2 — Design Builder**.
5. Wait for the message "Oustians V2 built · … steps · N issues". On a large file this can take up to a minute.
6. If N is more than 0, open page 01 and scroll left to find the **Build report** frame. Send Claude a screenshot of it.

To see the clickable prototypes, open page 03, then press **Present** (▶). Pick a flow from the left panel, such as "P5 · Messaging (ticks animate)".

## What it builds

| Page | Contents |
|---|---|
| 01 — Foundations & Motion | Cover and index. Colour tokens (Light + Dark) with WCAG contrast checks. EN and AR type ramps. Spacing, radius and elevation. The three-level motion system, motion tokens and a per-component motion spec. RTL and accessibility rules. |
| 02 — Components | Button (5 variants × 6 states), Icon button, Create button, Reaction (Fire, Insight, Same, Talk × Idle/Hover/Active), Message status (animated clock → ✓ → ✓✓ → teal ✓✓), Connect button, RSVP, Bottom nav, Header, Avatar + story ring, Badges, Input, Switch, Checkbox, Tabs, Toast with Undo, Offline banner, Skeleton, Empty state, Post card, Event card, Conversation row, Notification row. Every control's Hover and Pressed variants are wired with "While hovering" and "While pressing", so presses animate in the prototype. |
| 03 — Screens & Prototype | All P0 screens. Auth: AUTH-01 to 08 (no invite codes). Feed: FEED-01 to 05. Stories: STOR-01, 02. People: SRCH-01, CONN-01, PROF-01 to 03. Messaging: CHAT-01 to 03. Events: EVT-01 to 03. Groups: GRP-01 to 03. Notifications: NOTIF-01. Settings: SET-01 to 04. States: SYS-01 (loading, empty, error, offline). Desktop home. Admin: ADM-01, 02, 04, 05, 06 (ADM-03 invite codes is removed). Plus Arabic RTL and dark versions of the key screens. Everything is linked as clickable flows P1–P8. |

Variables: `Color · Light` and `Color · Dark` are kept as two collections because Starter allows only one mode per collection. There are also `Spacing`, `Radius` and `Motion` collections. Text styles are `EN/*` and `AR/*`. Effect styles are `Elevation/*` and `Focus/Ring`.

## Known limits

- **Starter plan:** at most 3 pages. If your file already has 3 pages, the builder puts the extra sections on an existing page and moves them sideways.
- **Arabic font:** IBM Plex Sans Arabic is used if Figma has it. Otherwise the builder falls back to Tajawal, the spec's fallback (D-02).
- **Magnetic buttons and haptics** can't be prototyped in Figma. On desktop screens, the magnetic CTAs are marked with a gold dashed outline, and their behaviour is written up on page 01.
- **Arabic copy** on the screens is a draft and needs a native review before launch. This includes the reaction names نار / فكرة / مثلي / نقاش.
- **Sample data:** names and the "Venue (sample)" text are placeholders. No real campus locations are invented.
