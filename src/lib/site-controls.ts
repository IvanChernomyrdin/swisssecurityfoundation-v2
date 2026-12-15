import { createContext, useContext } from "react";

export const SiteControls = createContext({ dark: false, contact: () => {} });
export function useSiteControls() {
  return useContext(SiteControls);
}

export const WorkspacePreferences =
  createContext<import("react").ReactNode>(null);
