import { assertGame } from "./isGame";

/**
 * Whether this is the one client which should write settings for the world on
 * startup. Not every GM can: an assistant may not be allowed to change them.
 */
export const isSettingsWriter = () => {
  assertGame(game);
  return (
    (game.users.activeGM?.isSelf ?? false) &&
    (game.user?.can("SETTINGS_MODIFY") ?? false)
  );
};
