import { useCallback, useMemo, useReducer, useRef, useState } from "react";

import { useRefStash } from "../../hooks/useRefStash";
import type { SettingsDict } from "../../settings/settings";
import { getSettingsDict } from "../../settings/settings";
import { StateContext } from "./contexts";
import { createUseSelectorHook } from "./reducerTools";
import { store } from "./store";
import type { Setters, State } from "./types";

/**
 * Top-level hook for settings state. This sets up the reducer and temporary
 * state
 */
export const useSettingsState = () => {
  const initialState = useMemo(
    // (the history isn't for changing here, and everything is compared on
    // every change)
    (): State => ({ settings: { ...getSettingsDict(), settingsHistory: [] } }),
    [],
  );
  const [tempState, dispatch] = useReducer(store.reducer, initialState);
  // what's been saved: the state "unsaved changes" compares against. It moves
  // on when changes are applied without closing.
  const [savedState, setSavedState] = useState(initialState);
  const savedStateRef = useRef(savedState);
  const tempStateRef = useRefStash(tempState);
  const setters = useMemo(() => {
    const setters: Partial<Setters> = {};
    for (const k of Object.keys(
      initialState.settings,
    ) as (keyof (typeof initialState)["settings"])[]) {
      setters[k] = (newVal: any) => {
        dispatch(store.creators.setSome({ newSettings: { [k]: newVal } }));
      };
    }
    return setters as Setters;
  }, [initialState]);
  const isDirty = useCallback(() => {
    return (
      JSON.stringify(tempStateRef.current) !==
      JSON.stringify(savedStateRef.current)
    );
  }, [tempStateRef]);

  const markSaved = useCallback((state: typeof initialState) => {
    savedStateRef.current = state;
    setSavedState(state);
  }, []);

  // a reactive version of isDirty, for showing in the UI
  const hasChanges = useMemo(
    () => JSON.stringify(tempState) !== JSON.stringify(savedState),
    [savedState, tempState],
  );

  function modify(fn: (state: SettingsDict) => void) {
    dispatch(store.creators.modify({ fn }));
  }

  return {
    tempState,
    tempStateRef,
    savedStateRef,
    setters,
    dispatch,
    isDirty,
    hasChanges,
    savedState,
    markSaved,
    modify,
  };
};

/**
 * A hook retrieve data from the state
 */
export const useStateSelector = createUseSelectorHook(StateContext);
