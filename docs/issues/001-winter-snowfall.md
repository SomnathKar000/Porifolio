# Add interactive winter Snowfall (inspired by LeetCode)

Labels: `enhancement`, `ui`
Branch: `feat/winter-snow`

## Summary
Add a decorative Snowfall effect: Flakes fall across the whole site and are pushed away from the visitor's cursor, as on leetcode.com's winter theme. Terms are defined in `GLOSSARY.md`.

## Reference behaviour (observed on leetcode.com)
- One full-screen `<canvas>`: `position: fixed; inset: 0; pointer-events: none; z-index: 9990; opacity: .9`, rendered at 2x device pixel ratio.
- Small, sparse flakes.
- A "Stop the snow" button next to a tree icon in the sidebar.
- Snow caps on cards and icons (out of scope here).

## Decisions (agreed)
1. **Rendering:** hand-rolled fixed canvas driven by `requestAnimationFrame`; no new dependency.
2. **Cursor:** Repulsion within a Repulsion radius of ~100-150px, fading with distance, with damping so Flakes drift back.
3. **Touch:** Flakes fall only; no touch interaction.
4. **Accessibility/perf:** disabled under `prefers-reduced-motion: reduce`; paused while the tab is hidden; Flake count scales with viewport area; canvas resized on window resize and capped at DPR 2.
5. **Snow toggle:** visible "Stop the snow" / "Let it snow" button in the Header beside the theme control; choice persisted in `localStorage`.
6. **Themes:** works in light and dark; Flake colour follows the theme context (white on dark, soft blue-grey on light).
7. **Snow season:** on by default 1 Dec - 7 Jan; off otherwise unless the visitor turns it on. A stored toggle choice overrides the date.
8. **Snow caps:** out of scope (see Follow-ups).

## Acceptance criteria
- [ ] Snow falls over every route and never blocks clicks, text selection or scrolling.
- [ ] Moving the mouse visibly pushes nearby Flakes away; they settle back after the cursor leaves.
- [ ] No interaction on touch devices; Flakes still fall.
- [ ] No animation when `prefers-reduced-motion: reduce`.
- [ ] Animation loop stops when the tab is hidden and resumes on return.
- [ ] Toggle works, is keyboard accessible, has an `aria-label`, and persists across reloads.
- [ ] Flakes are visible in both light and dark themes.
- [ ] Outside the Snow season the default is off; inside it the default is on.
- [ ] Holds ~60fps on a mid-range laptop; no new runtime dependencies; `npm run build` passes.

## Suggested implementation
- `src/components/Snowfall.tsx`: canvas, animation loop, pointer tracking (mouse only), cleanup on unmount.
- Read theme from `src/context/context.tsx`.
- Small `useSnowPreference` helper for season default + `localStorage`.
- Mount once in `App.tsx`; add the toggle to `Header.tsx`.

## Follow-ups (not in this issue)
- Snow caps on cards/icons.
- Optional wind/gust variation.

## Open items
- Confirm LeetCode's flakes actually react to the cursor (not verified from static screenshots); the cursor behaviour above is taken from the requirement.
