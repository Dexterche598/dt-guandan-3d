import { createStore } from "zustand/vanilla";

export const views = {
  room: "全景",
  seat: "座椅",
  lamp: "吊灯",
  side: "边桌",
} as const;
export type View = keyof typeof views;
export interface LobbyState {
  theme: number;
  joining: boolean;
  available: boolean;
  view: View | null;
  revision: number;
}

// Keep identities, game projections and rendering resources outside the UI store.
export function createLobby(theme: number) {
  const store = createStore<LobbyState>(() => ({
    theme,
    joining: false,
    available: false,
    view: null,
    revision: 0,
  }));
  function show(view: View | null) {
    const current = store.getState();
    if (view && (!current.available || current.joining)) return;
    // Choosing the same camera again also resets its orbit.
    store.setState({ view, revision: current.revision + 1 });
  }
  const controls = {
    theme(value: number) {
      store.setState({ theme: value });
    },
    busy(joining: boolean) {
      store.setState({ joining });
    },
    enable(available: boolean) {
      if (!available && store.getState().view) show(null);
      store.setState({ available });
    },
    onView(listener: (view: View | null) => void) {
      return store.subscribe((current, previous) => {
        if (current.revision !== previous.revision) listener(current.view);
      });
    },
  };
  return { store, controls, show };
}
