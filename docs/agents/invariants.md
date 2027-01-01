# Invariants

## Invariants

Each of these is a promise in the public API, and a spec or a type test proves
it. A change that weakens one is a breaking change, even when every spec stays
green.

- **A promised compile error has a type test, and the test has a probe.**
  The API promises that these fail to compile: a missing Token, a Provider
  declared before its dependencies, an unfilled Slot, a duplicate Token name, a
  Captive dependency (a transient counts by its declared `bound`), and `use` of
  a Module whose requirements are missing. Each `@ts-expect-error` needs a
  positive case beside it showing the same code compiles when it is correct.
  Without one, it can pass for the wrong reason.
- **No decorators and no `reflect-metadata`** (ADR 0001). Applications compile
  with `experimentalDecorators`, so a decorator-based API breaks there.
- **`get` and `resolve` always return a Promise.** That includes a Slot and a
  cached singleton. A synchronous fast path in the public types would break
  every caller the day a factory becomes async.
- **Disposal runs in reverse creation order and includes transients.** Whoever
  resolved a value owns it. Disposing twice does nothing, and resolving after
  disposal rejects. A Scope's disposal never touches singletons. When a
  Provider names no `dispose`, the value's `Symbol.asyncDispose` is called, and
  failing that its `Symbol.dispose`.
- **A factory that fails is not cached, and concurrent resolves share one
  in-flight promise.**
- **`override` never mutates.** It returns a new Container, and the original
  resolves exactly as before.
- **`@softistx/di-hono`'s Scope is lazy and always disposed of.** A request that
  resolves nothing creates no Scope and never calls `slots`; one that does has
  its Scope disposed of after `next()`, whether the handler returned or threw,
  and a disposal failure goes to `onDisposeError`, never into the response.
  `expose` finds the Scope of its own `di` only (a `WeakMap` keyed by the
  Context), never whatever is on `c.var.scope`.
- **The type checker stays affordable.** `packages/di/test/types/stress.ts`
  (60 Providers mixing every lifetime, Slots and two Modules) must not hit
  TS2589. Its cost when slice 4 landed: 92,089 instantiations (`tsc
  --extendedDiagnostics` on that file alone, from a temp tsconfig extending
  `tsconfig.base.json` with `noEmit`). A change that raises it by more than
  about 20% says why in its commit.
