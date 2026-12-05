# Handoff: range spends setting (#1624)

## Goal

Make combat ranges work for Trail of Cthulhu 2e as well as Fall of DELTA GREEN
(FoDG). One setting, `useExtendedRange`, used to turn on both the Extended
range band and "range spends" (points paid to shoot at a range, which don't add
to the roll). ToC 2e's Pulp mode wants spends without the Extended band. Its
Purist mode uses the same weapon pack (pistols have Near range with a spend),
and there a range with a spend must not be offered at all. So we split the
setting in two, and the attack panel offers only the ranges a weapon can
actually fire at.

## Current state

Branch `range-spends-setting`, pushed to `origin`, rebased onto `origin/main` at
`815bc489` (#1629 e2e-fixes). Three commits on top of main:

- `c209af6e` split range spends from extended range into their own setting;
  only offer ranges a weapon can fire at
- `1442328f` agents: one setting per rule (note in `AGENTS.md`, Settings)
- `d8d01b8f` range spends migration: leave a stored value alone, in case it
  runs again

No PR has been opened yet.

**Done and verified** (on `d8d01b8f`, after the rebase):

- `pnpm check` passes: typecheck, 1504 unit tests, lint, format, build.
- `pnpm e2e e2e/attacks.spec.ts e2e/weaponSheet.spec.ts e2e/catalogue.spec.ts`
  passes (25 tests).
- The plan is posted as a comment on issue #1624.
- Codex (GPT-6.2 Sol) reviewed the branch before the rebase. It raised two
  points: the migration-rerun bug (fixed in `d8d01b8f`) and the hidden spend
  on a disabled range (declined; see Open questions).

**Done but not verified:**

- The full e2e suite hasn't run on this branch since the rebase. Before the
  rebase, four specs failed on both this branch and the `main` of that time:
  `catalogue.spec.ts:201` and `:425`, `abilityLayout.spec.ts:114`,
  `keyboard.spec.ts:499`. They looked like fallout from #1626 (new weapons
  start with Point Blank), and #1629 seems to have fixed them: `catalogue`
  now passes. `abilityLayout` and `keyboard` haven't been re-run.
- Not clicked through by hand in the dev Foundry. The new strings in
  `en.json` need `podman restart fvtt-v14` to show up there.

## Decisions made

- **Split the setting; don't drop it.** We first considered removing the
  setting and letting weapon data decide everything. That fails for ToC 2e:
  with one weapon pack, a Purist world would still offer the pistols' Near
  range (it would just be free). Keeping two weapon packs, Purist and Pulp,
  was rejected as confusing. So:
  - `useExtendedRange` keeps its key and now only covers the Extended band. It
    still controls the NPC sheet's ER column and chevron, and the Extended row
    in the weapon config. Label: "Use Extended Range?".
  - New `useRangeSpends`, off by default, label "Use range spends?". With it
    off, a range with a spend greater than 0 **isn't offered at all**. Before
    the split, its spend was treated as 0 instead. In FoDG every Extended range
    has a spend (rifles 2) and handguns and SMGs pay 2 for Long, so this hides
    exactly the rule-dependent ranges.
- **Carrying the old value over:** `withSplitSettings`
  (`src/settings/withSplitSettings.ts`) copies `useExtendedRange` into
  `useRangeSpends` when the new key is missing. It runs in
  `validateImportedSettings` (older exports), `resolvePresetSettings` (the
  settings dialog's preset reducer, `applyPreset`, `reportedSettings`) and
  `applyPresetSettings` (first-run setup with a raw preset). This matters
  because `PresetV1` is published, so module presets may only set
  `useExtendedRange`.
- **The world migration** (`splitRangeSpendsFromExtendedRange` in
  `src/migrations/flaggedMigrations.ts`) sets `useRangeSpends` to true when
  `useExtendedRange` is on, **only if `useRangeSpends` has no stored value**
  (it checks `game.settings.storage.get("world")?.getSetting("investigator.useRangeSpends")`).
  Without that check, a batch where another migration failed would run again
  and overwrite a GM's later choice of `false`.
- **Attack panel** (`WeaponAttackPanel.tsx`):
  - It shows only the ranges that are offered, instead of greying out the rest.
    A single range is shown as text in the Range row, with its cost text if it
    has one.
  - The picked range is stored by name (`rangeName`), not index.
  - "Attack with" vs "Fire" uses the weapon's own configured ranges, not the
    ones the settings allow. Otherwise a pistol left with only Point Blank
    would say "Attack with".
  - If the weapon has ranges but the settings hide them all, it shows
    `WeaponHasNoRangesInWorld` instead of `WeaponHasNoRanges`.
- **Weapon config** (`WeaponConfig.tsx`):
  - The Spend column shows when `useRangeSpends` is on, or when any
    _turned-on_ range has a spend greater than 0. The Extended row shows when
    `useExtendedRange` is on, or when the weapon has Extended turned on.
  - When the setting is off but the weapon uses it, a warning `Callout`
    appears below the ranges (`RangeSpendsAreOff`, `ExtendedRangeIsOff`).
  - We don't dim the inputs: the user said dimming implies "disabled", and
    the inputs must stay usable so the spend can be removed.
- **NPC edit grid** (`WeaponsAreaEdit.tsx` / `WeaponRowEdit.tsx`) is
  unchanged: its ER column follows `useExtendedRange`. An earlier idea, showing
  that column only when a weapon already has Extended, was dropped: it's a
  catch-22, because you could never add the first one.

## Next steps

1. Open the PR from `range-spends-setting` to `main`. The body should cover
   the points above and reference #1624. Triage any Codex, CodeRabbit or
   Greptile comments within 20 minutes (see `AGENTS.md`, Pull requests), and
   merge with `gh pr merge --merge`.
2. Run the full `pnpm e2e` (it takes more than 10 minutes, so run it in the
   background). Confirm `abilityLayout.spec.ts:114` and `keyboard.spec.ts:499`
   pass now that #1629 is in. If they fail, check them against `origin/main`
   before blaming this branch.
3. Check by hand in the dev Foundry after `pnpm build` and
   `podman restart fvtt-v14`:
   - Combat settings show both toggles.
   - With the FoDG pistol, spends off: Long is hidden and the config warning
     shows. Spends on: "Long · 2" is offered.
   - A knife shows "Range: Point blank" as text.
4. The ToC 2e Pulp preset, wherever it lives (it isn't in `src/presets.ts`;
   possibly an external module), should set `useRangeSpends: true` and
   `useExtendedRange: false`. Its weapon pack should give pistols Near with a
   spend.

## Open questions / risks

- **Declined review point (waiting on the user):** with range spends off, a
  spend left on a range that's turned _off_ doesn't make the Spend column
  appear, so it can't be cleared until that range is turned on. We left it
  because such a spend has no effect, and turning the range on shows the
  column and the warning. The user can still ask for "always show any stored
  spend". It's a one-line change to `hasSpends` in `WeaponConfig.tsx`, but
  `WeaponRangeConfig.tsx` also disables the spend input while its range is
  off.
- **Behaviour change for existing worlds:** in a non-FoDG world that has FoDG
  pack weapons and the old setting off, ranges with a cost used to be free and
  are now hidden. Only the FoDG weapons pack (`src/packs/fallOfDeltaGreenWeapons/`)
  has non-zero spends. This is worth a line in the release notes.
- `podman exec fvtt-v14 …` failed in the last session with
  `crun: write to /proc/self/oom_score_adj: Permission denied`. That made
  Foundry's source hard to read; we used the `fvtt-types` declarations in
  `node_modules` instead.
- After a reboot, the e2e servers are down (`Can't reach Foundry at
  http://localhost:30099`). Start them with `pnpm e2e:foundry up`. If
  `system.json` changed, the tests ask for `pnpm e2e:foundry restart`.

## Key files

- `src/settings/settings.ts`: registers `useRangeSpends` and relabels
  `useExtendedRange`.
- `src/presets.ts`: `defaultSettings.useRangeSpends: false`; the FoDG preset
  sets it to true.
- `packages/investigator-fvtt-types/index.ts`: `PresetV1.useRangeSpends`, and
  docs on how the old key fills it. The JSON schemas in `schemas/` are
  regenerated with `pnpm generate:catalogue`.
- `src/settings/withSplitSettings.ts` (+ test): the single rule that fills
  `useRangeSpends` from `useExtendedRange`.
- `src/settings/resolvePresetSettings.ts`, `src/settings/validateImportedSettings.ts`,
  `src/startup/applyPresetSettings.ts`: where `withSplitSettings` is applied.
- `src/migrations/flaggedMigrations.ts` (+ test): the world migration
  `splitRangeSpendsFromExtendedRange`.
- `src/components/equipment/WeaponAttackPanel.tsx`: which ranges are offered,
  the single-range text, and the Attack/Fire label.
- `src/components/equipment/WeaponConfig.tsx`: the Spend column and Extended
  row visibility, and the warnings.
- `src/components/settings/Combat/CombatOptionsSettings.tsx`: the two toggles.
- `src/startup/reportedSettings.ts`: telemetry switch list (`useRangeSpends`).
- `public/lang/en.json`: `UseExtendedRange`, `UseRangeSpends`,
  `ExtendedRangeIsOff`, `RangeSpendsAreOff`, `WeaponHasNoRangesInWorld`.
- `e2e/weaponSheet.spec.ts` ("an open weapon sheet follows the range spends
  setting") and `e2e/attacks.spec.ts` (the costly-range attack): e2e coverage.
- `docs/fodg-preset.md`, `docs/fodg-combat-plan.md`: rule docs updated for the
  split.
- `AGENTS.md`, Settings: the new "One setting per rule" note citing this case.

## How to resume

```sh
git clone git@github.com:lumphammer/gumshoe-fvtt.git   # or use an existing checkout
cd gumshoe-fvtt
git fetch origin && git switch range-spends-setting
pnpm install
pnpm check                      # typecheck, tests, lint, format, build; must exit 0
pnpm e2e:foundry up             # e2e Foundry servers (ports 30099+)
pnpm build && pnpm e2e e2e/attacks.spec.ts e2e/weaponSheet.spec.ts e2e/catalogue.spec.ts
pnpm e2e                        # full suite, long
```

- The dev Foundry v14 runs in the podman container `fvtt-v14`
  (http://localhost:30014), with `build/` symlinked in. Run
  `podman restart fvtt-v14` after changing `en.json` strings.
- If vitest's typecheck reports a stale `PresetV1`, delete
  `node_modules/.pnpm/vitest@*/node_modules/vitest/dist/tsconfig.tmp.tsbuildinfo`.
- Commit style: one terse lower-case subject line, no trailers (see `AGENTS.md`).
