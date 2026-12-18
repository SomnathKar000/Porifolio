# Coding Standards

Rules for this project (React 18, TypeScript `strict`, Vite, Tailwind, React Router). Domain vocabulary lives in [`GLOSSARY.md`](./GLOSSARY.md); use those terms in names. Each rule says what to do and why, so you can judge edge cases instead of guessing.

## Decisions

Architectural decisions live in the home repo at `docs/agents/decisions.md`, not here. This file holds standing rules; it does not record why a one-off choice was made. If a rule here conflicts with a recorded decision, the decision wins and this file gets fixed.

## Function signatures

- Annotate parameters and the return type of every **exported** function. Inference is fine for local helpers.
- Up to two positional parameters. From three up, take one options object with named fields.
- No boolean flag parameters that switch behaviour (`render(item, true)`). Split into two functions or pass a named option.
- Make required inputs required. Use `?` only for inputs that have a real default, and apply the default in one place.
- Accept the narrowest type that works (`readonly string[]`, a `Pick<...>`), and return a concrete type, not a union the caller must re-narrow.
- Injectable sources of randomness and time are parameters with defaults (see `random` in `src/utils/snow.ts`), not hidden globals.

## Types: every `any` is a leak

- No `any`, `as any`, or `<any>`. The codebase currently has none; keep it that way.
- Unknown data is `unknown`, then narrowed with a type guard or a parser at the boundary (`fetch` responses, `localStorage`, `JSON.parse`, form data).
- Prefer discriminated unions over optional-field bags: `{ status: "ok"; data: T } | { status: "error"; message: string }`.
- Avoid `as` casts. If one is unavoidable, put it at a boundary, next to the check that justifies it.
- Do not widen a type to make an error go away. Fix the type or the caller.
- `// @ts-expect-error` is allowed with a reason on the same line; `@ts-ignore` is not.

## React Router data flow

The app uses the declarative `<BrowserRouter>` today. These rules apply to any route that uses a data router (`createBrowserRouter`, loaders, actions) and to anything we migrate to it.

- **Redirect from the action, not from an effect.** A mutation that should navigate returns `redirect(...)` from its `action`. Do not `useEffect` on `fetcher.data` / `navigation.state` to call `navigate()`; it runs after render, double-fires in StrictMode, and flashes the wrong screen.
- **Derive optimistic UI from `fetcher.formData`.** While a submission is in flight, render from `fetcher.formData` (what the user just sent). Fall back to loader data otherwise. Do not mirror it into `useState`; two copies of the truth drift apart.
- Loaders fetch, actions mutate, components render. No data fetching inside effects when a loader can do it.
- Validation errors come back from the action as data and are rendered; they are not thrown.

## Front-end state

- Keep state as close as possible to where it is used. Lift it only when two siblings need it.
- Store the minimum; **derive** everything else during render. If a value can be computed from props/state, it is not state.
- One owner per piece of state. If two components need to change it, they call the owner's setter; they do not each keep a copy.
- Server/route data belongs to the router (loaders/fetchers), not to `useState` + `useEffect`.
- Context is for genuinely app-wide values (theme, for example). It is not a shortcut around passing props two levels.
- Persisted state (`localStorage`) is read and written through one small module, wrapped in `try/catch`, and must work when storage is unavailable.

## Display formatting

- Format values for display at the edge (in the component or a view helper), never in state or in data modules. Data stays raw (numbers, ISO dates, enums).
- **One duration formatter.** All human-readable durations (`"2 yrs 3 mos"`, `"45s"`) go through a single shared function. Do not hand-roll `Math.floor(ms / 1000)` in components, and do not add a second formatter with slightly different rounding.
- Use `Intl.DateTimeFormat` / `Intl.NumberFormat` for dates and numbers rather than manual string building.
- Fixed display strings that appear in more than one place (labels, units) are named constants.

## One toast

- All user-facing notifications go through `src/components/ui/Toast.tsx` (`toast`, `toast.success`, `toast.error`, `toast.info`). Do not add another toast, snackbar, `alert()`, or ad-hoc banner.
- Toasts report the outcome of a user action (sent, failed, copied). They are not for validation messages that belong next to the field, and not for errors the user cannot act on.
- Need a new behaviour? Extend `Toast.tsx`; do not fork it.

## Interface design

### Deep modules

- A module should hide a lot behind a small interface. Prefer one function that does the whole job over five small exports the caller must sequence correctly.
- If a caller must know the internal order of operations, the interface is too shallow. Pull that knowledge into the module.
- Keep the exported surface minimal; everything else stays unexported. Adding an export is a design decision, not a convenience.

### Global APIs have one owner

- Anything that touches a global (`window`, `document`, `localStorage`, `matchMedia`, `requestAnimationFrame`, the document class list) is owned by exactly one module or component, and everyone else goes through it.
- Example: the `dark` class on `<html>` is owned by the context provider; nothing else toggles it. The Snow toggle's `localStorage` key is owned by `Snowfall`.
- Two owners for one global means silent fights (last write wins). If you find a second writer, remove it.
- Every listener added to a global is removed in the same effect's cleanup.

### Design for testability

- Put logic in pure functions in `src/utils/` and keep components thin. A component wires inputs to a pure function and renders the result (see `src/utils/snow.ts` vs `src/components/Snowfall.tsx`).
- Inject time, randomness and I/O instead of reaching for `Date.now()`, `Math.random()` or `fetch` inside the logic.
- A function you cannot test without mounting React or mocking a global has the wrong shape. Change the shape, not the test.
- Side effects live at the edge; the core takes values and returns values.

## Comments

- **Code is the documentation.** Name things so a comment is not needed. Local comments (inside function bodies, next to statements) are not written. If you feel the need for one, rename or extract a function instead.
- The only comments we write are **JSDoc on entry-point interfaces**: exported functions, components and types that other modules call. Say what it does, the contract (units, ranges, what it returns when it fails) and nothing about how.
- No commented-out code, no `TODO` without an issue number, no changelog-style comments (git has history).
- Exceptions, kept to one line: a non-obvious *why* that the code cannot express (a browser bug workaround, a deliberate magic number with its source).

## Testing

- The repo has no test runner yet. When tests are introduced, the standard is **Vitest** for unit tests and React Testing Library for components.
- Test **behaviour through the public interface**, not implementation details. Do not assert on internal state, private helpers or call counts unless the call *is* the behaviour.
- Cover pure modules first (`src/utils/*`); they give the most value for the least setup.
- Every bug fix lands with a test that failed before the fix.
- Deterministic only: no real timers, network, or randomness; inject fakes (see "Design for testability").
- Run a single test file while working; run the full suite once before opening a PR.

## Styling and UI

- Tailwind utility classes; no new CSS files unless a style cannot be expressed as utilities. Reuse `src/components/ui/*` before building a new primitive.
- Decorative motion (animation, effects) respects `prefers-reduced-motion`, can be switched off by the user, and never intercepts pointer events.
- Interactive controls need an accessible name (`aria-label` or visible text) and must work with the keyboard.

## Before opening a PR

- `npx tsc --noEmit` and `npm run build` pass.
- No new `any`, no new global owner, no second toast or formatter.
- The change is exercised in a real browser if it is visual or interactive.
- PR body follows the team PR template and links the issue it resolves (`Closes #N`).
