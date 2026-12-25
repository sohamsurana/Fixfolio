import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** False until the page's code has loaded and can react to what someone types or presses. */
export function useReady() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
