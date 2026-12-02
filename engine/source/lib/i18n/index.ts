import messages from "./messages.json";
export const locales = ["az", "tr", "en", "ru"] as const;
export type Locale = (typeof locales)[number];
export const languageNames: Record<Locale, string> = {
  az: "Azərbaycan dili",
  tr: "Türkçe",
  en: "English",
  ru: "Русский",
};
export function isLocale(value: unknown): value is Locale {
  return locales.includes(value as Locale);
}
export function translate(
  locale: Locale,
  source: string,
  values: unknown[] = [],
): string {
  const dictionary: Record<string, string[]> = messages;
  const key = dictionary[source] ? source : source.trim().replace(/\s+/g, " ");
  const text =
    locale === "az"
      ? source
      : (dictionary[key]?.[locales.indexOf(locale) - 1] ?? source);
  return text.replace(/\{(\d+)\}/g, (placeholder, index) =>
    Number(index) < values.length ? String(values[Number(index)]) : placeholder,
  );
}
