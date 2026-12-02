"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { isLocale, translate, type Locale } from "@/lib/i18n";
import { games } from "@/lib/catalog";
type Preferences = {
  locale: Locale;
  theme: "dark" | "light";
  motion: "system" | "reduce";
  fps: 30 | 60;
  volume: number;
  vibration: boolean;
};
const defaults: Preferences = { locale: "az", theme: "dark", motion: "system",fps:60,volume:0.3,vibration:false };
const key = "masaoyunu:preferences:v1",
  favoriteKey = "masaoyunu:favorites:v1";
type Value = {
  preferences: Preferences;
  setPreferences: (value: Partial<Preferences>) => void;
  t: (source: string, values?: unknown[]) => string;
  favorites: string[];
  toggleFavorite: (id: string) => void;
  loaded: boolean;
  notice: string;
  reduceMotion: boolean;
};
const Context = createContext<Value | null>(null);
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setValue] = useState(defaults),
    [favorites, setFavorites] = useState<string[]>([]),
    [loaded, setLoaded] = useState(false),
    [notice, setNotice] = useState(""),
    [systemMotion, setSystemMotion] = useState(false);
  useEffect(() => {
    function read() {
      try {
        const raw = JSON.parse(localStorage.getItem(key) || "null");
        setValue({
          fps:raw?.fps===30?30:60,
          volume:typeof raw?.volume==='number'?Math.max(0,Math.min(1,raw.volume)):0.3,
          vibration:raw?.vibration===true,
          locale: isLocale(raw?.locale) ? raw.locale : "az",
          theme:
            raw?.theme === "light" ||
            (!raw && localStorage.getItem("masaoyunu:theme") === "light")
              ? "light"
              : "dark",
          motion: ["system", "reduce"].includes(raw?.motion)
            ? raw.motion
            : "system",
        });
        const f = JSON.parse(localStorage.getItem(favoriteKey) || "[]");
        setFavorites(
          Array.isArray(f)
            ? [
                ...new Set(
                  f.filter(
                    (id: unknown): id is string =>
                      typeof id === "string" && games.some((g) => g.id === id),
                  ),
                ),
              ]
            : [],
        );
      } catch {
        setNotice("Ayarlar yalnız bu ziyarət ərzində saxlanılır.");
      }
      setLoaded(true);
    }
    read();
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setSystemMotion(media.matches);
    const change = () => setSystemMotion(media.matches);
    media.addEventListener("change", change);
    const sync = (e: StorageEvent) => {
      if (e.key === key || e.key === favoriteKey || e.key === null) read();
    };
    window.addEventListener("storage", sync);
    return () => {
      media.removeEventListener("change", change);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const reduceMotion =
    preferences.motion === "reduce" ||
    (preferences.motion === "system" && systemMotion);
  useEffect(() => {
    document.documentElement.lang = preferences.locale;
    document.documentElement.dataset.motion = reduceMotion ? "reduce" : "full";
  }, [preferences.locale, reduceMotion]);
  function setPreferences(value: Partial<Preferences>) {
    setValue((previous) => {
      const next = { ...previous, ...value };
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        setNotice("Ayarlar yalnız bu ziyarət ərzində saxlanılır.");
      }
      return next;
    });
  }
  function toggleFavorite(id: string) {
    setFavorites((previous) => {
      const next = previous.includes(id)
        ? previous.filter((g) => g !== id)
        : [...previous, id];
      try {
        localStorage.setItem(favoriteKey, JSON.stringify(next));
      } catch {
        setNotice("Sevimlilər yalnız bu ziyarət ərzində saxlanılır.");
      }
      return next;
    });
  }
  const t = useCallback(
    (source: string, values?: unknown[]) =>
      translate(preferences.locale, source, values),
    [preferences.locale],
  );
  return (
    <Context.Provider
      value={{
        preferences,
        setPreferences,
        t,
        favorites,
        toggleFavorite,
        loaded,
        notice,
        reduceMotion,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function usePreferences() {
  const context = useContext(Context);
  if (!context) throw new Error("PreferencesProvider is required");
  return context;
}
