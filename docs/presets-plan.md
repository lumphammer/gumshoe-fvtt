# New worlds and preset updates: implementation plan

For #1627, #1451 and trail-of-cthulhu-2e-fvtt#253.

Goals: show a new world's GM where to choose their game, without a pop-up; and
when a world's preset changes, let its GM bring the world into line without
losing what they've customised.

## Order of work

1. **Record the preset when it's applied** (the baseline). Out early: every
   save before a world has one loses information (see below).
2. **New worlds.** A badge leads to a page for choosing a preset.
3. **Trail's setup** (trail-of-cthulhu-2e-fvtt#253).
4. **What's modified** (#1451): badges, and an overview page.
5. **Preset updates**, on the overview page.
6. **Settings history** (the rest of #1451). Nothing depends on it.

## 1. The baseline

`presetBaseline` (`src/settings/presetBaseline.ts`) holds the preset's ID and
its values as they were when it was applied. It's written wherever
`systemPreset` is: a new world's first run, the settings window,
`CONFIG.Investigator.applyPreset`, and importing settings. It isn't exported.

It's only about the world's preset if its `presetId` matches `systemPreset`.
Presets need no version numbers, as we compare values; a module's author has
nothing to do.

Existing worlds have no baseline, so they get a guess on startup, before
anything else writes settings (`src/startup/recordPresetBaseline.ts`). The
settings window used to store every setting when it saved, so one which isn't
stored is newer than the last save, and the GM hasn't had a say in it: its baseline is
its default. The rest get the preset's current values, so any differences count
as the GM's.

While the preset isn't installed, `presetBaseline` holds which settings were
undecided instead, for when it is.

## 2. New worlds

- Only for a world on its first run (`migrateWorldIfNeeded`), never one that
  already exists. It starts with the Trail of Cthulhu preset, as now, so it
  works whatever they do.
- `awaitingPresetChoice` is on until they've chosen, and it's saved.
- The badge (`src/startup/installSettingsBadge.ts`) goes on the settings tab.
  Foundry's own `.notification-pip` is small, and faded along with the tabs
  (`.faded-ui`) until they're hovered over, which nothing inside them can
  escape. So ours goes next to the tabs, anchored to the button. It's only there
  while there's something to show.
- Our button in the settings tab has a badge too, with a number.
- A chat message, whispered to the GMs like Foundry's tips for new worlds, links
  to the page.
- The page lists presets, modules' first. Choosing one, or keeping the
  default (which leaves their other settings alone), clears the badge. So does
  choosing one any other way: the Core page, importing settings, or a module.
- No modules are on in a new world, so the page also lists those which aren't
  but have presets, with a button for Foundry's module management. Presets are
  installed by code, so this goes by a flag in their `module.json`, or a list of
  those from before it (`getInactivePresetModules`). Turning one on reloads the
  world, and the badge is still there.
- If we ever ask about usage stats on startup again (`askOnStartup`), new
  worlds get the question on this page instead of in a dialog.

## 3. Trail's setup

- Its presets show on the page without it doing anything.
- The page lists adventures in active modules' compendiums too, which open
  Foundry's importer once a game's been chosen. So it stays in the menu after
  that (`showNewWorldPage`), until the GM says they're done with it.
- Ship its changelog as `CHANGELOG.md`, which is where Big Bad Module Manager
  looks. It has nothing else for us to integrate with.

## 4. What's modified

- "Modified" compares with the preset as it is now, which is what choosing it
  again would give.
- Each setting belongs to one settings page, in a list (`settingPages.ts`)
  which TypeScript makes us keep complete. A link is "modified" or "unsaved" if
  anything under it is, and unsaved wins.
- The overview page shows each setting's preset, saved and unsaved values, and
  links to its page. The number of changes at the top of the window goes to it.
- Any of them can be reset to the preset's value from there. Like any other
  change, it isn't saved until they say so.
- Lists count as one setting, and differ or don't. The overview says what's
  been added, removed and changed.

## 5. Preset updates

For each setting, comparing the baseline, the preset now, and the world:

| Preset changed | World changed    | What happens                 |
| -------------- | ---------------- | ---------------------------- |
| no             | yes              | modified: nothing to do      |
| yes            | no               | offered, ticked              |
| yes            | yes, differently | offered, unticked, with both |
| yes            | to match         | nothing to do                |

- A setting missing from the baseline is newer than it, so its baseline is the
  default.
- Nothing changes until the GM says so. Whatever they choose, the baseline
  becomes the preset as it is now, and the badge goes until it changes again.
- Lists are offered whole. A GM who wants some of a change can leave it
  unticked and edit their list.
- The badge goes on the settings tab and our button, as for new worlds, and the
  Changes page is in the settings menu while there's something to see to
  (`getPresetUpdates`).
- What's taken or left is saved with the rest of the window's changes.
- What the preset has changed, and the GM hasn't, doesn't count as modified.
  Once they've left it, it does.
- A stat for Pillars can only be taken if it's one of the PC stats they'll have.
- This replaces the question we used to ask Trail of Cthulhu worlds on startup.
  The answer still counts (`getTrailOfCthulhuKeysAsked`).

## 6. Settings history

- `settingsHistory` has an entry for each time our settings were saved: when,
  who, how, and each changed setting's old and new values
  (`recordSettingsChange`). Only the latest 100 are kept.
- Changes, not snapshots: everyone is sent world settings when they join, and a
  snapshot is about 5 KB. Most entries are well under 1 KB.
- Saving in the settings window and `CONFIG.Investigator.applyPreset` are
  recorded. Migrations, a new world's first setup, and anything which writes
  settings by itself aren't. Each entry makes sense without the others, so
  these gaps don't matter.
- A failed save records whatever did get saved. Failing to record something
  never fails the save.
- It's linked to from the Core and Changes pages. An entry's page is a table
  like the overview's, and each setting can be changed back, which isn't saved
  until they say so.
- There's no undoing a whole entry: settings may have been changed again since.
