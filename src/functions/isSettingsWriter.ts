import { assertGame } from "./isGame";

/**
 * Whether this is the one client which should write settings for the world on
 * startup. Not every GM can: an assistant may not be allowed to change them.
 */
export const isSettingsWriter = () => {
  assertGame(game);
  return (
    game.users.getDesignatedUser(
      (user) => user.active && user.isGM && user.can("SETTINGS_MODIFY"),
    )?.isSelf ?? false
  );
};
