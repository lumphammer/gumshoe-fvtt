import { assertGame } from "../functions/isGame";
import { findHealthAbility, getHealth } from "../module/attacks/health";

type HealthWatcher = {
  /** update options key for Health before a change: unique to this watcher */
  key: string;
  /** whether to watch this change, before it's made */
  isWatched: (actor: Actor.Implementation, options: object) => boolean;
  /** after a change, on the client which made it (so it owns the actor) */
  onChange: (actor: Actor.Implementation, before: number) => void;
};

/**
 * Do something when an actor's Health changes.
 *
 * Health usually lives in a general ability, synced to the actor's "health"
 * resource. A change to either ends up changing the ability, so we watch
 * that, and only watch the resource for actors without one. Before the change
 * we stash Health in the update options, keyed by the uuid of the updated
 * document (one options object is shared by a whole batch update), and
 * afterwards pass it on.
 */
export function watchHealth({ key, isWatched, onChange }: HealthWatcher): void {
  const stash = (
    options: object,
    document: { uuid: string | null },
    actor: Actor.Implementation,
  ) => {
    const health = getHealth(actor);
    if (health === null || document.uuid === null) return;
    const stashOptions = options as Record<string, Record<string, number>>;
    stashOptions[key] ??= {};
    stashOptions[key][document.uuid] = health;
  };

  const handleChange = (
    options: object,
    document: { uuid: string | null },
    actor: Actor.Implementation,
    userId: string,
  ) => {
    assertGame(game);
    if (game.userId !== userId || document.uuid === null) return;
    const before = (
      options as Record<string, Record<string, number> | undefined>
    )[key]?.[document.uuid];
    if (before !== undefined) onChange(actor, before);
  };

  Hooks.on("preUpdateItem", (item, changes, options) => {
    const actor = item.actor;
    if (
      !actor ||
      (changes as { system?: { pool?: unknown } }).system?.pool === undefined ||
      !isWatched(actor, options) ||
      findHealthAbility(actor)?.id !== item.id
    ) {
      return;
    }
    stash(options, item, actor);
  });

  Hooks.on("updateItem", (item, _changes, options, userId) => {
    if (item.actor) handleChange(options, item, item.actor, userId);
  });

  Hooks.on("preUpdateActor", (actor, changes, options) => {
    const resources = (
      changes.system as { resources?: Record<string, { value?: unknown }> }
    )?.resources;
    if (
      resources?.["health"]?.value === undefined ||
      !isWatched(actor, options) ||
      findHealthAbility(actor) !== undefined
    ) {
      return;
    }
    stash(options, actor, actor);
  });

  Hooks.on("updateActor", (actor, _changes, options, userId) => {
    handleChange(options, actor, actor, userId);
  });
}
