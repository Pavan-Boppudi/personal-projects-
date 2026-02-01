export function hasLocalStorage(): boolean {
  try {
    if (typeof window === "undefined") return false;
    if (!("localStorage" in window)) return false;
    const key = "__kbio_ls_test__";
    window.localStorage.setItem(key, "1");
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function localStorageGet(key: string): string | null {
  try {
    if (!hasLocalStorage()) return null;
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function localStorageSet(key: string, value: string): boolean {
  try {
    if (!hasLocalStorage()) return false;
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function localStorageRemove(key: string): boolean {
  try {
    if (!hasLocalStorage()) return false;
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

