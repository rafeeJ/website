/**
 * Dark mode without a framework. The visitor's choice is stored in
 * localStorage ("light" | "dark"; absent = follow the OS), and the `dark` class
 * on <html> drives all styling. <ThemeHead /> sets the class before first paint.
 */
export type ThemeChoice = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "theme";
const EVENT = "themechange";
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

export function getThemeChoice(): ThemeChoice {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
}

export function getResolvedTheme(): ResolvedTheme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function apply(choice: ThemeChoice) {
  const dark = choice === "dark" || (choice === "system" && media().matches);
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  window.dispatchEvent(new CustomEvent(EVENT));
}

export function setTheme(choice: ThemeChoice) {
  if (choice === "system") localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, choice);
  apply(choice);
}

/** Calls `cb` whenever the resolved theme changes. Returns an unsubscribe function. */
export function onThemeChange(cb: (theme: ResolvedTheme) => void): () => void {
  const handler = () => cb(getResolvedTheme());
  const osHandler = () => getThemeChoice() === "system" && apply("system");
  window.addEventListener(EVENT, handler);
  media().addEventListener("change", osHandler);
  return () => {
    window.removeEventListener(EVENT, handler);
    media().removeEventListener("change", osHandler);
  };
}

/** Wires up every `[data-theme-choice]` button on the page. */
export function bindThemeButtons(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>("[data-theme-choice]").forEach((el) => {
    el.addEventListener("click", () => {
      setTheme(el.dataset.themeChoice as ThemeChoice);
      el.closest("details")?.removeAttribute("open");
    });
  });
}

/** Close any open `<details class="menu">` when clicking outside it or pressing Escape. */
export function bindMenus() {
  const closeAll = (except?: Element | null) =>
    document.querySelectorAll("details.menu[open]").forEach((d) => d !== except && d.removeAttribute("open"));
  document.addEventListener("click", (e) => closeAll((e.target as Element).closest("details.menu")));
  document.addEventListener("keydown", (e) => e.key === "Escape" && closeAll());
}
