import { createContext, useContext } from "react";
import type { Role, Member, Tracked, Notice } from "./model";
export type State = {
  roles: Role[];
  user: Member | null;
  saved: number[];
  tracked: Tracked[];
  notices: Notice[];
  refresh: () => Promise<void>;
  updateUser: (member: Member) => void;
  reloadRoles: () => Promise<void>;
  toggle: (id: number) => void;
  notify: (text: string) => void;
  signOut: () => void;
};
export const Session = createContext<State>(null!);
export const usePortal = () => useContext(Session);
