# Fall of DELTA GREEN combat: implementation plan

Goal: give INVESTIGATOR the crunchy FoDG combat rules (Lethality, three-round
burst, full-auto, walking fire), built on a general "target and apply damage"
layer that benefits every preset.

Page references are to _Fall of DELTA GREEN_ (combat chapter pp. 089–107, plus
the rules summary at the back of the book, which is clearer than the chapter
text and wins where they disagree).

## Rules as we will implement them

### Wound states (p. 094)

Derived purely from the Health pool — no separate status field:

| Health    | State             |
| --------- | ----------------- |
| > 0       | OK                |
| 0 to −5   | Hurt              |
| −6 to −11 | Seriously Wounded |
| ≤ −12     | Dead              |

NPCs can die below 0 instead (0 is still Hurt): `npcsDieBelowZero` for the
world, and "Below 0 Health" on each NPC to override it either way
(`src/module/attacks/belowZero.ts`). A Lethality result which would leave one
Seriously Wounded kills them. The FoDG preset leaves the setting off, as only
creatures do there.

"Reduced to X" outcomes set Health to `min(current, X)`. Undo restores the
stored pre-application value.

A Hurt attacker adds +1 to their opponents' Hit Thresholds (p. 094).
With `useHurtPenalties` on, their General tests (but not Health's) are at +1
Difficulty too, and Investigative spends ask first (`src/module/hurt/`).

With `useConsciousnessTests` on, a PC's Health first dropping below 0, or first
reaching Seriously Wounded, posts a chat card for a consciousness test
(`src/module/consciousness/`). The Difficulty is how far below 0 Health is when
they roll, without Hurt's +1 (as in the books' examples). Straining for a bonus
stops at −11, and never calls for another test. Failing gives them Foundry's
Unconscious status, which is taken away by hand. The card asking for the test
is deleted once it's made or no longer needed.

With `useMastery` on (Trail of Cthulhu 2e, PG p. 85), a PC with a rating of 8+
in a weapon's ability can spend 1 point on an extra die for the hit roll
(`src/module/mastery/`), as they can for General tests. `hitDie` is the higher
of the two. The point doesn't add to the roll, or count towards an autofire
minimum spend.

### Surprise

With `useSurprise` on (GUMSHOE SRD; PG pp. 84, 92 in Trail of Cthulhu 2e;
`src/module/surprise/`), the GM gives characters the Surprised status:

- Their General tests are at +2 Difficulty, and so are the Hit Thresholds of
  whoever they attack.
- With `surpriseLowersHitThreshold` on, their own Hit Threshold is −2 (only
  Trail of Cthulhu 2e has this). It's noted on the attack when it's made, so
  the card doesn't change when the status goes, and can be changed there.
- With classic initiative they act last. That's worked out when the fight
  starts (until then they're listed by initiative), when the GM sorts the
  combatants after that, and at each new round. Surprising someone mid-round doesn't move them until the GM
  sorts.
- The status is cleared as the round ends. Outside a fight, the GM clears it.

Finding out who's surprised is left to the GM, as is losing whole rounds to it.

### Darkness

With `useDarkness` on (p. 084; PG p. 97; `src/module/darkness/`), each target on
an attack's card has a level of darkness, which adds to their Hit Threshold by
range: 0/0/+1 at night, 0/+1/+2 in the dark, and +1/+2/+3 in pitch black, for
point blank, close, and anything further.

It starts from the scene, which has its own setting on the Environment tab of
its config. We don't use Foundry's darkness level, as that's about how the map
looks (its "night" is as dark as it goes).

"Lit up" is −1, for anyone carrying a light, or in the glow of one. It starts
on if the scene's dark and their token is giving off light. For FoDG, where someone
lit up gets nothing from the darkness, set theirs to None as well. An attacker
with a light treats it as one level lighter, so choose that.

Left to the GM: tests that rely on vision, Alertness and Stealth Modifiers,
Stability tests in pitch black, and creatures which can see in the dark.

### Healing by spending points

A General ability can restore another pool (`healing` on the ability, set up in
its config; `src/module/healing/`): First Aid and Health (PG p. 90 in Trail of
Cthulhu 2e), or Psychotherapy and Stability. The rates are on the ability, so a
character can have better ones. Whoever's Seriously Wounded can be stabilised,
but not healed.

The buttons go by what the patient needs: Stabilise if they're Seriously
Wounded, otherwise Restore. Calming someone doesn't depend on their Stability,
so that's always there. It warns if more's picked than they've lost, but only to
players who can see the patient's points (OBSERVER), as on the card.

Players can't change each other's characters, so the active GM's client is asked
over the socket. It checks the request, then moves the points and posts the
`healing` card in one batch, so it all happens or none of it does. The GM can
undo a card that a GM's client posted: a player could have written any other.

Left to the GM: only going back to where they were before the scene, any test
that's needed first, and any lower limit.

### Safe havens, and regaining a few points

A PC can refresh a few General abilities in a safe haven (FoDG p. 126, PG
p. 115 in Trail of Cthulhu 2e; `src/module/refreshes/`): `havenRefreshCount`
says how many (0 turns it off), and `havenExcludedAbilities` which can't be. Being
Exhausted, and adaptations, count as they do for other refreshes. An ability's
sheet can also regain some of its points ("Some…"), exactly as many as asked
for.

Both post a `refresh` card, which takes the points back if it's undone (the
haven wasn't safe). If some have been spent since, the pool stops at its
minimum. Whoever posted the card has to own the character for it to be undone,
or a player could write one for the GM to undo about someone else's.

We don't know when a session starts, so once a session is up to the players: the
panel says when that character last did it, going by the chat log.

### Lethality (p. 093 + rules summary + Impact rules)

A Lethality rating is `L<rating><asterisks><Hs>`, e.g. `L1`, `L2*`, `L1H`,
`L1**HH`. Modifiers stack. Roll one die `d` and compare against consecutive
bands:

| Die result              | Outcome                                                             |
| ----------------------- | ------------------------------------------------------------------- |
| `d ≤ R`                 | Dies (Health → −12)                                                 |
| `R < d ≤ R + A`         | Seriously Wounded (→ −6); if already Hurt or worse, dies            |
| `R + A < d ≤ R + A + H` | Hurt (→ 0); if already Hurt, Seriously Wounded; if already SW, dies |
| `d > R + A + H`         | Damage `5 × R + d`, minus armor                                     |

e.g. `L1**HH`: 1 kills; 2–3 Seriously Wounded; 4–5 Hurt; 6 does 11 damage.

- Armor only reduces the final damage band ("assuming there's a damage roll for
  you to survive").
- Full cover subtracts 1 from `R`, for both the band check and the `5 × R`
  damage (p. 096). `R` can therefore reach 0 while the attack is still a
  Lethality attack, so "has Lethality" is a separate flag from the rating.
- Targets immune to Lethality skip the bands: damage is `5 × R + d`, minus
  armor (p. 093).

### Gunfire on humans (p. 092)

Interpretation: the author uses "0 or below" to mean the Hurt band. Any gunfire
damage instance against a human that would leave them Hurt (0 to −5) does an
extra 6 damage. Applied per instance, so it can trigger on a target that was
already Hurt.

- Burst example (p. 100): 6 → 1 → −2 → −8. ✔
- Full-auto example (p. 100): **known erratum** — the numbers don't reconcile
  under any reading. Don't use it as a test case.

Applies to firearms only, to human targets only (ghouls and other once-human
monsters are exempt unless the Handler rules otherwise).

### Critical hits (p. 104)

A successful unmodified 6 with margin ≥ 5 over the Hit Threshold: roll two
instances of damage and add them together.

### Cover (p. 096)

Per-target, chosen on the chat card:

- Exposed: Hit Threshold −1
- Partial: no change
- Full: Hit Threshold +1, Lethality rating −1

### Three-round burst (p. 100)

Declare before rolling. Spend at least 3 Firearms points (they add to the
roll). Instances of damage per target: `1 + min(2, ⌊margin / 3⌋)`. Each
instance is applied in sequence (order matters for "already Hurt" and gunfire).

### Full-auto (p. 100)

Declare before rolling. Spend at least 5 points from Firearms, Athletics and
Stability combined; only the Firearms points add to the roll. Damage becomes
L1 (or the weapon's own Lethality for machine guns). Roll one Lethality die per
target downrange — the player picks the targets; no geometry checks.

Machine guns (BAR, M60, …) are always full-auto, use Heavy Weapons, and need no
minimum spend.

### Walking fire (p. 100)

From a full-auto or burst attack, spend either 2 Firearms/Heavy Weapons, or 1
Firearms/Heavy Weapons + 2 Athletics, to hit one more target within 3 yards of
the previous one. The _original_ result must meet the new target's Hit
Threshold. Repeatable. A burst can never exceed three bullets in total.

We generalise this: a weapon's `ammoPerBurst` (default 3) is its burst size,
snapshotted onto the attack as `burstSize`, and caps the bullets shared out.
One target still takes at most three, so walking spreads a bigger burst.

### Shot Dry and Jams (p. 101)

- Shot Dry: unmodified 6 on a full-auto roll empties the weapon (ammo → 0),
  but grants two damage instances on two targets, or three on one target.
  Undisciplined firers also shoot dry on a 1, without the bonus damage.
- Jam: two consecutive unmodified 1s on a full-auto weapon jam it.

### Out of scope for now

Detailed armor (per damage type, shotgun spread, helmet head-only, body armor
removing an asterisk), explosion ranges, impact/falling, called shots,
suppressive fire, evasion, non-lethal attacks, rubber/special ammunition.

## Current code (as of `62c939fd`)

- `src/components/equipment/performAttack.ts` — rolls one hit + one damage die
  into a single `PoolTerm`, spends from one ability (+ a UI-only bonus pool),
  consumes `ammoPerShot`. No targets.
- `src/startup/installAbilityCardChatWrangler.tsx` /
  `src/components/messageCards/AttackCard.tsx` — card state is read from
  `data-*` attributes in the message HTML.
- Health is a general ability linked to resource `health` (or legacy-named
  "Health"); `installResourceUpdateHookHandler.ts` syncs pool ↔
  `system.resources.health`.
- Hit Threshold / Armor are preset-defined numeric stats
  (`system.stats.hitThreshold`, `system.stats.armor`); PCs have no Armor stat
  by default, so both must be treated as optional.
- `src/functions/systemSocketActions.ts` — player → GM socket requests.
- `src/components/settings/Combat/CombatOptionsSettings.tsx` — home for the
  new toggles.

## Architecture

1. **An `attack` chat message subtype** (`AttackMessageModel`), whose
   `system` data holds the weapon (UUID plus name/image snapshots), range,
   hit roll, damage formula, unused damage rolls, and the targets
   `{ tokenUuid, cover, armorOverride, damageRolls[], applied }`. The rules
   code works on a plain `AttackData` object; a type test keeps it in step
   with the schema. Attack messages from before the subtype (with `data-*`
   attributes) keep rendering as they always did, without targets.
2. **Pure rules functions** with Vitest coverage, using the book examples as
   cases: effective Hit Threshold, instance count (burst / crit / shot dry),
   `resolveLethality`, gunfire adjustment, sequential application → final
   Health + wound state.
3. **Lazy per-target damage rolls.** Instance count depends on the target's
   Hit Threshold and cover (both adjustable on the card), so dice are rolled
   when a target row is resolved, not up front. This also makes late-added
   targets and walking fire the same code path.
4. **Permissions.** The card author (and GM) can act on the card and update
   the message. Players may apply damage to any target; if they don't own the
   target token, the request goes to the GM client via a new socket action.
   Outcomes are computed at apply time from stored dice plus live target data.

## Data model changes

- **Weapon**
  - `lethality: { enabled, rating, asterisks, hs }`
  - `isGunfire: boolean`
  - `fireModes: "single" | "selective" | "alwaysAuto"`
  - `fullAutoLethality` (default L1, for selective-fire weapons)
  - `ammoPerBurst` (default 3), `ammoPerFullAuto` (default 10)
  - `lastRollWasOne` (or similar) for jam tracking
- **NPC and PC**: `isHuman` (default true), `immuneToLethality` (default
  false). On a PC they're on the sheet's options tab, as they rarely change.
- **Settings** (combat options page):
  - `useDamageApplication`
  - `useGunfireOnHumans`
  - `useCriticalHits`
  - `useLethalityAndAutofire` (Lethality, burst, and full-auto; see Phase 4)
  - `useWalkingFire`
  - `useShotDryAndJams`
  - `useExtendedRange` (the Extended range band, and spends to shoot at a
    range at all, p. 098; with it off, a range with a spend isn't offered)
  - `fullAutoSpendAbilities`: a list of ability names (default Athletics and
    Stability) for full-auto spends, edited on its own settings page; names
    vary by preset and language. Walking fire may want its own list.

### Settings, presets, and import/export

All new settings are part of the preset format and are exportable:

- Add each as an **optional** field on `PresetV1`
  (`packages/investigator-fvtt-types/index.ts`), with doc comments.
- Add each to `defaultSettings` in `src/presets.ts`. It is typed
  `Required<PresetV1>` and is the base layer in `applyPreset`
  (`src/components/settings/store.ts`), so applying an older preset that lacks
  the new keys falls back to these defaults (all FoDG options off; the ability
  names default to "Athletics" / "Stability").
- Create the settings with `exportable: true` and a validator (the
  `createSettingBoolean` / `createSettingString` factories provide one).

Import tolerance (general rule: importing an older export must always work):

- This already holds. `superValidator` (`src/settings/settings.ts`) wraps every
  exportable setting's validator in `.optional()`, and the import applies the
  result with `setSome`, which uses `Object.assign`. Keys that are missing from
  an old export leave the current values untouched.
- Add a regression test in `validateImportedSettings.test.ts`: an export
  without the new keys (e.g. the existing `ashen_stars_export.json` fixture)
  validates, and the new keys are absent from the result instead of being set
  to a value.
- The reverse case isn't covered: `superValidator` is `.strict()`, so
  importing an export from a _newer_ version (one with keys this version
  doesn't know) is rejected. That's out of scope here; changing it would mean
  switching to `.strip()`.

## Phases

### Phase 1 — targeting and damage application (all presets)

- Capture `game.user.targets` at attack time into the message data; fall back to
  "apply to selected token(s)" if there were none.
- New attack card: per-target rows with effective Hit Threshold (cover
  selector, Hurt modifier), hit/miss, armor (overridable), each damage
  instance, predicted Health + wound state, Apply / Undo.
- Socket action for applying damage to unowned tokens.
- Gunfire-on-humans and critical hits (behind settings).
- `NPC.isHuman` field; `Weapon.isGunfire` field.

Decisions made while implementing Phase 1:

- A critical hit's two rolls are added together into **one** instance of
  damage, so armor applies to the total once.
- Armor uses the magnitude of the stat, so "Armor -1" (statblock style) and
  "Armor 1" both reduce damage by 1.
- Applying damage doesn't clamp Health to the Health ability's `min` (NBA NPC
  Health has `min: 0`, which would make wound states unreachable).
- A target without a `hitThreshold` stat uses 3.
- Attacks have **one target** (single shots, and bursts in Phase 3). Rolling
  with several tokens targeted uses the first, with a warning; the card's
  "Add target" / "Change target" button replaces it. A replacement target
  inherits the old one's damage rolls, since they belong to the attack. The
  data stays a list so full-auto and walking fire can allow more.
- Damage rolls belong to the attack, not the target. The attack's own damage
  roll (shown on the card) starts in `unusedDamageRolls`, and targets take
  from there before anything new is rolled. Removing a target puts its rolls
  back, so removing and re-adding (or changing) a target never changes the
  damage. Only rolls beyond those (e.g. a crit's second die) are fresh.
- Players see the target's Hit Threshold and hit/miss, but only see Health
  numbers if they have Observer permission on the target. Everyone sees the
  resulting wound state.
- Only the message author (or a GM) can edit targets or apply/undo damage.
  If they don't own the target, the active GM's client does it via socket,
  after checking the requester is the author or a GM. (Later, every card
  edit moved to the GM's client, one at a time per card, so two people
  editing a card at once can't lose an edit: see `editAttack`.)

### Phase 2 — Lethality

- Weapon Lethality fields + sheet UI (with a `L1**HH`-style display).
- `resolveLethality` with full band logic, cover reduction, immunity.
- `NPC.immuneToLethality`.

Decisions made while implementing Phase 2:

- Lethality uses the raw damage die, not the weapon's damage total. Weapon
  damage and range modifiers don't apply to it.
- Modifiers stack: the bands are `≤ R` kill, then one per asterisk
  (Seriously Wounded, or dead if already Hurt+), then one per H (Hurt, one
  step worse if already wounded), then `5 × R + die` damage. Wound results
  never raise Health.
- Under Lethality, a critical hit is **two separate Lethality rolls**,
  applied in order (adding Lethality dice together means nothing; cf. Shot
  Dry's "extra chances for Lethality").
- Gunfire on humans applies after Lethality too, including to an H result.
- Full cover reduces the rating by 1, so `L1` behind cover is `L0`: no kill
  band, `0 + die` damage.
- The weapon's Lethality is snapshotted onto the attack message when the
  attack is made (if the setting is on). Weapons take the book's notation
  in a single text field.

### Phase 3 — fire modes and three-round burst

- Fire-mode selector in the weapon attack panel; minimum spend of 3.
- Per-mode ammo consumption.
- Instance count from margin; sequential application.

Decisions made while implementing Phase 3:

- Ammo counting stays opt-in per weapon ("Uses ammo?"). FoDG's default is
  not to count (p. 096); the box-out's "count ammo, a burst of full-auto is
  10+" is a balancing dial (p. 101). Weapons get "ammo per burst" (3) and
  "ammo per full-auto" (10); fire modes needing more rounds than are left
  are disabled.
- A critical hit on a burst applies to the **first bullet**: two dice added
  together for plain damage, or two Lethality rolls, then the remaining
  bullets as normal. (This makes crits fairly likely on bursts, since a
  burst's minimum spend of 3 means any 6 totals 9+, but denying them seemed
  against the spirit of the rules.)
- Each bullet is its own instance of damage (armor and gunfire per bullet),
  or its own Lethality die.
- Cover changes the margin, so it can change the bullet count after the
  fact; the card asks for more rolls if needed.
- Fire mode is chosen in the weapon's attack panel. The sheet's weapon rows
  (quick attacks) always fire single shots.
- "Always full-auto" weapons fire single shots until Phase 4.

### Phase 4 — full-auto

- Multi-ability spend UI (Firearms/Heavy Weapons + Athletics + Stability,
  total ≥ 5; only the weapon ability adds; no minimum for always-auto weapons).
- Full-auto Lethality per target.
- Shot Dry and Jams.

Decisions made while planning Phase 4:

- Critical hits **do** apply to full-auto, alongside Shot Dry (they are not
  replaced by it). Reasoning, from research and asking around:
  - The minimum spend of 5 can be made up with Stability and Athletics, which
    don't add to the roll, so a natural 6 on full-auto often won't reach a
    margin of 5. Crits aren't the near-certainty they first look like.
  - Machine guns (Heavy Weapons) have no minimum spend, and should be able to
    crit when they do well.
- Crits are decided **per target**, from the margin over that target's own
  Hit Threshold. A crit gives that target one extra Lethality die, as for
  single shots and bursts, and stacks with Shot Dry's extra dice.
- **Shot Dry's extra dice** are handed out on the card: each target row gets a
  "Shot Dry" toggle, and at most two rows can be marked. One marked row gets 3
  dice; two marked rows get 2 each. With a single target, it's marked
  automatically.
- **One setting for Lethality and autofire:** "Use Lethality and autofire?"
  replaces both "Use Lethality?" and "Use autofire?", since full-auto damage
  _is_ Lethality and the rules are too intertwined to split. (A three-way
  setting was considered and felt like overkill.) Neither setting has been
  released yet (last release v10.123), so no migration is needed.
- **Jams count successive full-auto rolls only**, for any weapon fired on
  full-auto, small arms included. Otherwise an M16 fired single-shot could
  jam while an M1 Garand never could. A single shot or burst resets the
  count, and so does a new fight: when a full-auto roll comes up 1, the
  weapon records the current combat's id (or none, outside combat). The next
  full-auto roll jams only if it's also a 1 _and_ the recorded combat id
  matches the current one.
- **Undisciplined firers** (shooting dry on a 1) are left out for now; they'd
  need an "undisciplined" flag on actors.
- Phase 4 is split into **4a** (full-auto, the multi-ability spend, several
  targets) and **4b** (Shot Dry and Jams).

Decisions made while implementing Phase 4a:

- Selective-fire weapons offer single, burst, and full-auto. Always-auto
  weapons (machine guns) only fire full-auto, including quick attacks from the
  sheet's weapon rows. Without the setting, everything fires single shots.
- Full-auto's Lethality is snapshotted onto the attack like any other: L1 for
  small arms, or a machine gun's own rating (L1 if it has none). It goes
  through the same resolution as everything else, so cover, armor, gunfire,
  immunity and per-target crits all just work.
- Rather than one setting each for the Athletics and Stability names, there's
  a list of "full-auto spend abilities" (default Athletics and Stability) on
  its own settings page under Combat. The attack panel shows a spend row for
  each listed ability the attacker has, only on full-auto. Their points come
  off those abilities' pools after the attack.
- Full-auto takes **all** the user's targeted tokens (never the selection,
  which is usually the shooter). The card's "Add targets" button adds any
  targeted (or else selected) tokens not already on the card; each row can
  be removed. Targets are added one at a time, so the first takes the
  attack's own damage roll and the rest roll their own.

Decisions made while implementing Phase 4b:

- One setting, "Use Shot Dry and jams?", shown under (and only working with)
  "Use Lethality and autofire?".
- Shot Dry is decided when the attack is made and stored on it
  (`isShotDry`). The weapon's ammo goes to 0 if it counts ammo; either way
  the card says it's empty and must be reloaded.
- The extra dice are Lethality instances after the target's own (and after
  a crit's), so they stack with crits. A lone target gets them
  automatically; otherwise each target row has a "Shot dry" checkbox, with
  at most two chosen (if somehow more are, only the first two count). The
  choice locks once a chosen target has had damage applied. A target that's
  missed gets nothing.
- Targets for full-auto are all added before any damage is rolled, so a
  first target doesn't roll a lone target's three dice only to lose them
  when the next is added.
- Jams: the weapon has `jammed` and `pendingJam` (`{ combatId }`, or null).
  The fight is the active combat the attacker is a combatant in, else any
  combat they're in, else the viewed scene's combat, else null. A jammed
  weapon can't attack (panel, quick attack, and `performAttack` all check);
  the panel shows the repair rules and a "Clear jam" button, since the fix
  is an ordinary test. The card notes when an attack jams the weapon.

### Phase 5 — walking fire

- "Walk fire" card action with the two payment options.
- Compare the original result against the new target's effective Hit
  Threshold.
- Enforce the three-bullet cap for bursts.

Decisions made while implementing Phase 5:

- A "Use walking fire?" setting (under "Use Lethality and autofire?"), and a
  separate "Walking fire spend abilities" list (default Athletics), on its
  own settings page. The Combat settings menu now starts with Combat options.
- The card offers one button per way of paying: 2 points of the weapon's
  ability, or 1 point of it plus 2 of each listed ability the attacker has.
  Buttons the attacker can't afford are disabled. Walking needs an existing
  target to walk from; there's no range check (the 3 yards is up to the
  table).
- Clicking takes the user's target (or selection). If the original result
  wouldn't hit it (with partial cover, the default), the walk is refused
  without spending anything. Otherwise the points are taken (refunded if
  anything fails), the target is added marked "walked fire", and its damage
  is rolled. Removing a walked target doesn't refund the points.
- A burst's bullets (`burstSize`, usually three) are shared out in target
  order: each target gets its own margin-based count, capped by what earlier
  targets left. A target with none left takes no damage, and walking stops
  once all of them have hit.
  Cover changes on an earlier target can move bullets between targets.
- Full-auto walking adds a target exactly like "Add targets" (one Lethality
  die), just paid for; the difference is geometry, which we don't check.
- "Change target" disappears once fire has been walked (it would merge the
  walked targets' rolls into one).
- A Shot Dry attack's lone target gets its extra dice automatically, so
  walking (or adding targets) onto a second one first ticks the lone target
  explicitly, so it keeps them.

### Phase 6 — wound status effects

Show the wound state on tokens (and in the combat tracker) as Foundry status
effects: Hurt, Seriously Wounded, and Foundry's own `dead`.

- Two new statuses, `hurt` and `seriouslyWounded`, are always registered in
  `CONFIG.statusEffects` (with fixed `_id`s), so they can be used by hand
  even without the setting. Icons come from game-icons.net (CC BY 3.0), as a
  placeholder. Dead is Foundry's `dead` (`CONFIG.specialStatusEffects.DEFEATED`),
  applied as an overlay as the combat tracker does.
- A setting, "Apply wound status effects?" (default off), on the Combat
  options page. Not under damage application: Health changes from sheets,
  token bars and refreshes too, and the thresholds are standard GUMSHOE, not
  just FoDG.
- Statuses follow Health, not the attack card. `preUpdateItem` /
  `preUpdateActor` stash the wound state before a Health change in the update
  options; `updateItem` / `updateActor`, on the client that made the change,
  swap the old state's status for the new one. Serialised per actor with
  `createKeyedQueue`, since the item ↔ resource sync fires both hooks.
- Custom keys added to the options in `preUpdate*` hooks do reach the
  `update*` hooks: the client backend copies them back onto the operation
  before sending it, and the server echoes it. One options object is shared
  by a whole batch update, so key the stash by document id. Check unlinked
  tokens (where item updates become actor delta updates) still fire both.
- Only on a **change** of wound state, so a status set by hand (e.g. the GM
  marks an NPC dead at Health 4) survives Health changes within the same
  state. The three statuses are exclusive; healing above 0 clears them all,
  Dead included.
- Only the status is set, not `combatant.defeated` (`isDefeated` reads the
  status). If the GM marks a combatant defeated in the tracker and it's later
  healed, the flag stays set; that's acceptable.
- The transition logic is a pure function with unit tests; the Foundry glue
  is a startup hook handler.

Known wrinkles:

- The `updateActor` → ability sync clamps the pool to the ability's `min`, so
  editing an NPC token bar with a `min: 0` Health ability can't go below Hurt.
  A Health ability matched only by its legacy name (not linked to the
  resource) doesn't sync from the token bar at all, so the bar and the
  statuses can disagree.
- Turning the setting on doesn't backfill statuses for actors who are
  already wounded; they catch up on their next change of wound state.

### Phase 7 — token bars below zero

Not FoDG-specific, but part of the same push to make INVESTIGATOR work for
combat-heavy games: token bars should show Health all the way down to −12, not
stop at 0.

How resources work (for reference):

- Actors have `system.resources`, a free-form map of `{ min, max, value }`
  (`createResourcesField`). Any general ability can link itself to one
  (`linkToResource` + `resourceId`), and `installResourceUpdateHookHandler`
  syncs pool/rating/min to the resource, and resource value back to linked
  abilities (clamped to the ability's range).
- Health, Stability, Sanity and Magic used to be hard-coded resources. The
  `setResourceIdForAbilities` migration links abilities with those names, and
  the sync still falls back to the names for unmigrated content (which only
  syncs ability → resource).
- `InvestigatorTokenDocument.getTrackedAttributes` offers every
  `resources.*` as a bar.

Why bars stop at 0: Foundry ignores `min` everywhere.
`TokenDocument#getBarAttribute` returns only `{ value, max }`; `Token#_drawBar`
fills `clamp(value, 0, max) / max`; and `Actor#modifyTokenAttribute` (token HUD
edits) clamps to `[0, max]`. Linking Health to a custom resource doesn't help,
since every resource goes through the same path.

Plan:

- **Every bar honours its `min`** (null counts as 0). Not just Health:
  Stability in several presets uses the same 0 / −6 / −12 steps.
- `InvestigatorTokenDocument.getBarAttribute` adds the resource's `min`.
- A new `InvestigatorToken` (`CONFIG.Token.objectClass`) overrides `_drawBar`
  to fill by `(value − min) / (max − min)`, clamped. Animation only copies
  `{ value, max }`, so read `min` from the token document rather than the data
  passed in.
- Colour: a bar whose `min` is below 0 runs from Foundry's bar1 green
  (`#7FFF00`) at max, to amber (`#FFBF00`) at 0, to Foundry's red (`#FF0000`)
  at −6 and below, mixed linearly in RGB as Foundry does. The steps are the
  GUMSHOE thresholds, so they're absolute, not proportions of the range. Bars
  with `min` ≥ 0 keep Foundry's colours (including bar2's blues).
- Faint tick marks at 0 and −6 (where they're inside the range), so a bar
  that's 60% full at Health 0 still reads as Hurt.
- `InvestigatorActor.modifyTokenAttribute` clamps bar edits to
  `[min, max]`, so the token HUD can set negative values.
- Always on, no setting.
- Fill fraction and colour are a pure function with unit tests; the Foundry
  overrides stay thin.

Decisions made while implementing Phase 7:

- Foundry animates bars by changing the token document's `bar1`/`bar2` in
  place, so `min` survives animation (checked frame by frame), but the token
  still reads it from the document to be safe.
- Foundry's own green-to-red mix goes through a muddy `#BF7F00` at the
  midpoint, hence a separate amber stop.
- `modifyTokenAttribute` still calls the `modifyTokenAttribute` hook with the
  actor as a third argument, as Foundry does (fvtt-types leaves it out).
