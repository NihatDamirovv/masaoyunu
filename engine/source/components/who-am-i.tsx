"use client";
import { GameVictory } from "./game-victory";
import { SetupSlider } from "./setup-slider";
import { useEffect, useRef, useState } from "react";
import {
  newWho,
  moveWho,
  expireWho,
  whoWords,
  type WhoCategory,
  type WhoState,
} from "@/lib/games/who-am-i";
import { usePreferences } from "./preferences";
import { locales } from "@/lib/i18n";
const categories: Record<WhoCategory, string> = {
  all: "Qarışıq",
  animals: "Heyvanlar",
  food: "Yeməklər",
  objects: "Əşyalar",
  jobs: "Peşələr",
};
const categoryIds = Object.keys(categories) as WhoCategory[];
const turnDurations = [30, 60, 90];
export function WhoAmI() {
  const { t, preferences, reduceMotion } = usePreferences();
  const [names, setNames] = useState(["", ""]),
    [rounds, setRounds] = useState(3),
    [duration, setDuration] = useState(60),
    [category, setCategory] = useState<WhoCategory>("all"),
    [game, setGame] = useState<WhoState | null>(null),
    [now, setNow] = useState(0),
    [error, setError] = useState(""),
    [leaving, setLeaving] = useState(false),
    [busy, setBusy] = useState(false);
  const lock = useRef(false),
    unlock = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const tick = () => {
      const time = Date.now();
      setNow(time);
      setGame((s) => (s ? expireWho(s, time) : s));
    };
    tick();
    const timer = setInterval(tick, 200);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      if (unlock.current) clearTimeout(unlock.current);
    };
  }, []);
  function begin() {
    const s = newWho(
      names.map((name, i) => name.trim() || t("Oyunçu {0}", [i + 1])),
      rounds,
      duration,
      category,
    );
    if (!s) {
      setError(t("Oyunçu adları fərqli və 1–24 simvol olmalıdır."));
      return;
    }
    setGame(s);
    setError("");
    setLeaving(false);
  }
  function act(action: "start" | "correct" | "skip" | "next") {
    if (lock.current) return;
    const time = Date.now();
    setNow(time);
    setGame((s) => (s ? moveWho(s, action, time) || s : s));
    lock.current = true;
    setBusy(true);
    unlock.current = setTimeout(() => {
      lock.current = false;
      setBusy(false);
    }, 300);
  }
  const seconds = game?.deadline
      ? Math.max(0, Math.ceil((game.deadline - now) / 1000))
      : 0,
    player = game ? game.names[game.turn % game.names.length] : "",
    round = game
      ? Math.min(game.rounds, Math.floor(game.turn / game.names.length) + 1)
      : 1;
  const ranking = game
    ? game.names
        .map((name, i) => ({ name, score: game.scores[i], index: i }))
        .sort((a, b) => b.score - a.score || a.index - b.index)
    : [];
  return (
    <section
      className={`solo-page who-page ${reduceMotion ? "who-still" : ""}`}
    >
      <h1>{t("Mən kiməm?")}</h1>
      <GameVictory
        message={
          game?.phase === "finished" &&
          !!ranking[0] &&
          ranking[0].score !== ranking[1]?.score &&
          t("{0} qalib gəldi!", [ranking[0].name])
        }
      />

      <p>
        {t(
          "Telefonu alnında, ekranı dostlarına tərəf tut. Sözü görmədən tap; dostların izah etsin.",
        )}
      </p>
      <p className="who-note">
        {t(
          "Dostlarla əyləncə oyunudur. Nəticələr əl ilə qeyd olunur və kupon qazandırmır.",
        )}
      </p>
      {!game ? (
        <div className="who-setup">
          <h2>{t("Oyunu hazırla")}</h2>
          <SetupSlider
            label={t("Oyunçu sayı")}
            options={["2", "3", "4", "5", "6", "7", "8"]}
            value={names.length - 2}
            onChange={(index) =>
              setNames((old) =>
                Array.from({ length: index + 2 }, (_, i) => old[i] || ""),
              )
            }
          />
          <div className="who-names">
            {names.map((name, i) => (
              <label key={i}>
                {t("Oyunçu {0}", [i + 1])}
                <input
                  maxLength={24}
                  value={name}
                  placeholder={t("Oyunçu {0}", [i + 1])}
                  autoComplete="off"
                  onChange={(e) =>
                    setNames((old) =>
                      old.map((v, k) => (k === i ? e.target.value : v)),
                    )
                  }
                />
              </label>
            ))}
          </div>
          <SetupSlider
            label={t("Kateqoriya")}
            options={categoryIds.map((id) => t(categories[id]))}
            value={categoryIds.indexOf(category)}
            onChange={(index) => setCategory(categoryIds[index])}
          />
          <SetupSlider
            label={t("Raund sayı")}
            options={["1", "2", "3", "4", "5"]}
            value={rounds - 1}
            onChange={(index) => setRounds(index + 1)}
          />
          <SetupSlider
            label={t("Hər növbə üçün vaxt")}
            options={turnDurations.map((n) => t("{0} saniyə", [n]))}
            value={turnDurations.indexOf(duration)}
            onChange={(index) => setDuration(turnDurations[index])}
          />
          {error && <p role="alert">{error}</p>}
          <button className="button button-primary" onClick={begin}>
            {t("Oyunu başlat")}
          </button>
        </div>
      ) : (
        <>
          <div className="solo-stats">
            <strong>{t("Raund {0}/{1}", [round, game.rounds])}</strong>
            <span>{t(categories[game.category])}</span>
          </div>
          {game.phase === "ready" && (
            <div className="who-ready">
              <span aria-hidden="true">?</span>
              <h2>{t("Növbə: {0}", [player])}</h2>
              <p>
                {t(
                  "Telefonu alnına qaldır. Hazır olanda dostun “Başla” düyməsinə toxunsun.",
                )}
              </p>
              <p>{t("Kart yalnız “Başla” basılandan sonra açılır.")}</p>
              <button
                className="button button-primary"
                disabled={busy}
                onClick={() => act("start")}
              >
                {t("Başla")}
              </button>
            </div>
          )}
          {game.phase === "playing" && (
            <>
              <div
                className="who-timer"
                role="timer"
                aria-label={t("Qalan vaxt")}
              >
                <strong>{seconds}</strong>
                <span>{t("saniyə")}</span>
              </div>
              <p>{t("Növbə: {0}", [player])}</p>
              <div
                className="who-card"
                key={game.word}
                style={{
                  animationTimingFunction: `steps(${Math.round(preferences.fps * 0.3)})`,
                }}
              >
                <span aria-hidden="true">?</span>
                <strong>
                  {game.word !== null
                    ? whoWords[game.word].text[
                        locales.indexOf(preferences.locale)
                      ]
                    : ""}
                </strong>
              </div>
              <div className="who-controls">
                <button
                  className="button button-light"
                  disabled={busy || seconds === 0}
                  onClick={() => act("skip")}
                >
                  {t("Keç")}
                </button>
                <button
                  className="button button-primary"
                  disabled={busy || seconds === 0}
                  onClick={() => act("correct")}
                >
                  {t("Tapdım")}
                </button>
              </div>
              <p aria-live="polite">
                {t("Tapıldı: {0} · Keçildi: {1}", [game.correct, game.skipped])}
              </p>
            </>
          )}
          {game.phase === "turn_end" && (
            <div className="who-ready">
              <h2>{t("Vaxt bitdi!")}</h2>
              <p>{t("Növbə: {0}", [player])}</p>
              <strong>
                {t("Tapıldı: {0} · Keçildi: {1}", [game.correct, game.skipped])}
              </strong>
              <p>{t("Telefonu növbəti oyunçuya ötür.")}</p>
              <button
                className="button button-primary"
                disabled={busy}
                onClick={() => act("next")}
              >
                {t(
                  game.turn + 1 >= game.names.length * game.rounds
                    ? "Nəticələri göstər"
                    : "Növbəti oyunçu",
                )}
              </button>
            </div>
          )}
          {game.phase === "finished" && (
            <div className="who-ready">
              <h2>{t("Oyun bitdi!")}</h2>
              <p>
                {t(
                  ranking.filter((p) => p.score === ranking[0].score).length > 1
                    ? "Birinci yer paylaşıldı!"
                    : "Qalib: {0}",
                  [ranking[0].name],
                )}
              </p>
              <p>{t("Hər tapılan söz 1 xal verir. Keçmək xal azaltmır.")}</p>
            </div>
          )}
          {game.phase !== "playing" && (
            <table className="who-scores">
              <caption>{t("Nəticə cədvəli")}</caption>
              <thead>
                <tr>
                  <th scope="col">{t("Oyunçu")}</th>
                  <th scope="col">{t("Hesab")}</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((p) => (
                  <tr key={p.index}>
                    <th scope="row">{p.name}</th>
                    <td>{p.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {game.phase === "finished" ? (
            <button
              className="button button-primary"
              onClick={() => {
                setGame(null);
                setLeaving(false);
              }}
            >
              {t("Yenidən")}
            </button>
          ) : leaving ? (
            <div className="who-exit">
              <p>{t("Cari oyun bitsin? Nəticələr silinəcək.")}</p>
              <button
                className="button button-light"
                onClick={() => setLeaving(false)}
              >
                {t("Davam et")}
              </button>
              <button
                className="button button-light"
                onClick={() => {
                  setGame(null);
                  setLeaving(false);
                }}
              >
                {t("Oyundan çıx")}
              </button>
            </div>
          ) : (
            <button
              className="button button-light"
              onClick={() => setLeaving(true)}
            >
              {t("Oyundan çıx")}
            </button>
          )}
        </>
      )}
    </section>
  );
}
