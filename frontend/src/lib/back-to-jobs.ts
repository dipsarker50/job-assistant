/**
 * Remembers the list a job was opened from, so that "All jobs" goes back to the same filters and scroll position.
 * Only for this browser tab.
 */
const LIST = "jobs-list";
const OPENED = "jobs-opened";

export function rememberList() {
  sessionStorage.setItem(LIST, location.pathname + location.search);
}

export function rememberOpening(path: string) {
  rememberList();
  sessionStorage.setItem(OPENED, path);
}

/** Called when a job page opens. Gives the address of the list, and whether it is the page just before this one. */
export function readList(path: string) {
  const opened = sessionStorage.getItem(OPENED);
  // Later pages add to the history, and then "back" would not be the list any more.
  if (opened === path) sessionStorage.setItem(OPENED, `${path}#${history.length}`);
  return {
    list: sessionStorage.getItem(LIST) ?? "/jobs",
    isPrevious: sessionStorage.getItem(OPENED) === `${path}#${history.length}`,
  };
}
