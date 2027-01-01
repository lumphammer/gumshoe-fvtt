import { useNavigationContext } from "@lumphammer/minirouter";
import { FoundryRenderSerialContext } from "@lumphammer/shared-fvtt-bits/src/FoundryAppContext";
import { useContext, useEffect } from "react";

import { takeRequestedPage } from "../../module/SettingsClass";

/**
 * Goes to the page asked for with `openSystemSettings`, both when the window
 * opens and if it's already open (which renders it again).
 */
export const GoToRequestedPage = () => {
  const { navigate } = useNavigationContext();
  const serial = useContext(FoundryRenderSerialContext);
  useEffect(() => {
    const page = takeRequestedPage();
    if (page) navigate("root", page);
  }, [navigate, serial]);
  return null;
};

GoToRequestedPage.displayName = "GoToRequestedPage";
