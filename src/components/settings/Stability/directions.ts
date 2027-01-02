import { createDirection } from "@lumphammer/minirouter";

export const stabilityStates = createDirection("stabilityStates");
export const bondsSettings = createDirection("bondsSettings");
export const pillarsSettings = createDirection("pillarsSettings");
export const revelationsSettings = createDirection("revelationsSettings");
export const sourcesSettings = createDirection("sourcesSettings");
export const disordersSettings = createDirection("disordersSettings");
export const traumaTypes = createDirection("traumaTypes");
// trauma types are routed by index, so that changing a type's id doesn't
// change the route
export const traumaType = createDirection<number>("traumaType");
