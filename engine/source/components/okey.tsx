"use client";
import { Pass } from "../../offline-games";
import { GameVictory } from "./game-victory";
import { useState } from "react";
import { createPortal } from "react-dom";
import { usePieceDrag } from "./use-piece-drag";
import "./table-interactions.css";
import {
  newOkey,
  moveOkey,
  okeyView,
  okeyTile,
  okeyMeld,
  okeyMeldPoints,
  okeyPlan,
  type OkeyState,
} from "@/lib/games/okey";
import { usePreferences } from "./preferences";
import {
  useTableSession,
  tableLevels,
  type TableLevel,
} from "./use-table-session";
import { RewardWallet } from "./reward-wallet";
const create = (l: TableLevel, friend: boolean) => newOkey(l, Math.random, friend);
const play = (s: OkeyState, input: Record<string, unknown>) =>
  moveOkey(s, input);
const colors = ["Qırmızı", "Mavi", "Qara", "Sarı"];
export function Okey({ reward = false }: { reward?: boolean }) {
  const { t, reduceMotion, preferences } = usePreferences();
  const a = useTableSession({
      game: "okey-101",
      field: "okey",
      reward,
      create,
      play,
      project: okeyView,
    }),
    s = a.state;
  const [selected, setSelected] = useState<number[]>([]),
    [draft, setDraft] = useState<number[][]>([]),
    [hint, setHint] = useState(""),
    [sort, setSort] = useState("color"),
    [rackOrder, setRackOrder] = useState<number[]>([]);
  const [viewing,setViewing] = useState<number|null>(null);
  const active = s?.localTurn ?? 0;
  const names = a.friend ? ["Player 1","Player 2","Bot 1","Bot 2"] : ["Player 1","Bot 1","Bot 2","Bot 3"];
  const name = (seat: number) => names[(active+seat)%4];
  const enabled = !!s && s.outcome === "playing" && !a.busy && !a.uncertain,
    canLay = enabled && s?.phase === "discard";
  const pending = draft.flat(),
    groups = s
      ? draft.map((g) => okeyMeld(g, s.indicator)).filter((m) => m !== null)
      : [];
  const pairRoute = groups.length > 0 && groups.every((m) => m.type === "pair"),
    points = groups.reduce((n, m) => n + okeyMeldPoints(m), 0);
  const pointsRoute =
    groups.length > 0 && groups.every((m) => m.type !== "pair");
  const openingReady =
    s?.opened[0] === "pairs"
      ? pairRoute
      : s?.opened[0] === "points"
        ? pointsRoute || (pairRoute && s.opened.includes("pairs"))
        : (pairRoute && groups.length >= 5) || (pointsRoute && points >= 101);
  function clear() {
    setSelected([]);
    setDraft([]);
    setHint("");
  }
  async function move(input: Record<string, unknown>) {
    if (await a.move(input)) {
      clear();
      if (a.friend && input.kind === "discard") setRackOrder([]);
    }
  }
  function tile(
    id: number,
    small = false,
    face?: { color: number; value: number },
  ) {
    const f = okeyTile(id, s!.indicator),
      shown = face || f;
    return (
      <span
        className={`ok-tile ok-color-${shown.color} ${small ? "ok-small" : ""} ${f.wild ? "ok-wild" : ""}`}
        style={{
          animationTimingFunction: `steps(${Math.round(preferences.fps * 0.3)})`,
        }}
      >
        <b>{shown.value}</b>
        <small>{f.wild ? "★" : f.fake ? "◇" : "●"}</small>
      </span>
    );
  }
  const tileLabel = (id: number) => {
    const f = okeyTile(id, s!.indicator);
    return `${t(colors[f.color])} ${f.value}${f.wild ? " · Okey" : f.fake ? ` · ${t("Saxta okey")}` : ""}`;
  };
  function addDraft() {
    if (!s || !okeyMeld(selected, s.indicator)) {
      setHint("Seçilən daşlar uyğun per və ya cüt deyil.");
      return;
    }
    setDraft([...draft, selected]);
    setSelected([]);
    setHint("");
  }
  function suggest(pairs: boolean) {
    if (!s) return;
    const plan = okeyPlan(s.hand, s.indicator, pairs);
    setSelected([]);
    setDraft(plan.map((m) => m.ids));
    setHint(
      !s.opened[0] &&
        (pairs
          ? plan.length < 5
          : plan.reduce((n, m) => n + okeyMeldPoints(m), 0) < 101)
        ? "Açılmaq üçün ən az 101 xal və ya 5 cüt lazımdır."
        : plan.length
          ? "Perləri yoxla, sonra masaya aç. Son atış üçün 1 daş saxla."
          : "Hazır per tapılmadı.",
    );
  }
  const ordered = s
    ? [...s.hand].sort((a, b) => {
        const ai = rackOrder.indexOf(a),
          bi = rackOrder.indexOf(b);
        if (ai >= 0 || bi >= 0)
          return (ai < 0 ? Infinity : ai) - (bi < 0 ? Infinity : bi);
        const x = okeyTile(a, s.indicator),
          y = okeyTile(b, s.indicator);
        return sort === "color"
          ? x.color - y.color || x.value - y.value || a - b
          : x.value - y.value || x.color - y.color || a - b;
      })
    : [];
  const { drag, handlers } = usePieceDrag<number, string>(
    (x, y) => {
      const target =
        document
          .elementFromPoint(x, y)
          ?.closest("[data-ok-drop]")
          ?.getAttribute("data-ok-drop") ?? null;
      return { x, y, target };
    },
    (id, target) => {
      if (!enabled || !s?.hand.includes(id)) return;
      if (target.startsWith("rack:")) {
        const other = Number(target.slice(5)),
          index = ordered.indexOf(other);
        if (index < 0 || other === id) return;
        const next = ordered.filter((tile) => tile !== id);
        next.splice(index, 0, id);
        setRackOrder(next);
        return;
      }
      if (!canLay || draft.length > 0) return;
      if (target === "discard") void move({ kind: "discard", tile: id });
      else {
        const [kind, meld, slot] = target.split(":");
        if (kind === "extend")
          void move({ kind, tile: id, meld: Number(meld), side: slot });
        if (kind === "replace")
          void move({
            kind,
            tile: id,
            meld: Number(meld),
            position: Number(slot),
          });
      }
    },
  );
  if (a.friend && s?.outcome === "playing" && viewing !== active)
    return <Pass player={active} name={name(0)} onContinue={() => setViewing(active)}/>;
  return (
    <section
      className={`solo-page table-page ok-page ${reduceMotion ? "table-still" : ""}`}
    >
      <h1>Okey 101</h1>
      <GameVictory
        message={!a.busy && s?.winner != null && (a.friend || s.outcome === "won") && (a.friend ? names[s.winner] + " qalib gəldi!" : t("Qalib gəldin!"))}
      />

      <p>
        {t(
          "101 xal və ya 5 cütlə açıl. Daş götür, perləri düz və son daşı ataraq əlini bitir.",
        )}
      </p>
      <p className="table-note">
        {a.friend ? "2 oyunçu · 2 bot · 101 xal və ya 5 cüt" : t(
          "1 əl · 3 bot · sabit 101/5 cüt · əlavə cəriməsiz. Hər dəfə sən başlayırsan.",
        )}
      </p>

      {a.offer && (
        <div className="m-reward-notice">
          <strong>{a.offer.gift_name}</strong>
          <p>
            {t("Qələbə: 100 xal")} · {t(tableLevels[s?.difficulty || a.level])}
          </p>
          <small>{t("TEST kodları real hədiyyə deyil.")}</small>
        </div>
      )}
      {a.error && <p role="alert">{t(a.error)}</p>}
      {hint && <p role="status">{t(hint)}</p>}
      {!a.ready && <p>{t("Gözlə…")}</p>}
      {s && (
        <>
          <div className="ok-opponents">
            {[1, 2, 3].map((p) => (
              <div key={p}>
                <strong>{name(p)}</strong>
                <span>
                  {s.counts[p]} {t("daş")}
                </span>
                <small>
                  {s.opened[p]
                    ? t(
                        s.opened[p] === "pairs"
                          ? "Cütlə açılıb"
                          : "Perlə açılıb",
                      )
                    : t("Açılmayıb")}
                </small>
              </div>
            ))}
          </div>
          <div className="ok-center">
            <div>
              <small>{t("Göstərici")}</small>
              {tile(s.indicator, true)}
            </div>
            <div>
              <small>{t("Ortada")}</small>
              <b>{s.stockCount}</b>
            </div>
            <div>
              <small>{t("Atılan daş")}</small>
              {s.discards[3].length ? (
                tile(s.discards[3].at(-1)!, true)
              ) : (
                <b>—</b>
              )}
            </div>
            <div>
              <small>{t("Hesab")}</small>
              <b>{s.score}</b>
            </div>
          </div>
          <p className="table-status" role="status">
            {a.friend && s.winner != null ? names[s.winner] + " qalib gəldi!" : a.busy
              ? t("Botlar oynayır…")
              : s.outcome === "playing"
                ? t(
                    s.phase === "draw"
                      ? "Daş götürmək növbəsidir."
                      : "Perləri aça və ya bir daş ata bilərsən.",
                  )
                : t(
                    a.view?.award
                      ? "Təbriklər, mükafat qazandınız!"
                      : s.outcome === "draw"
                        ? "Ortada daş qalmadı. Əl qalibsiz bitdi."
                        : s.outcome === "won"
                          ? "Qalib gəldin!"
                          : "Bu dəfə alınmadı.",
                  )}{" "}
            {!a.friend && s.winner ? names[s.winner] : ""} {a.view?.award?.code}
          </p>
          {s.outcome === "playing" && s.phase === "draw" && (
            <div className="table-actions">
              <button
                className="button"
                disabled={!enabled}
                onClick={() => void move({ kind: "draw" })}
              >
                {t("Ortadan götür")}
              </button>
              <button
                className="button button-light"
                disabled={!enabled || !s.discards[3].length}
                onClick={() => void move({ kind: "take" })}
              >
                {t("Atılanı götür və masaya qoy")}
              </button>
              <small>
                {t(
                  "Atılan daş yalnız dərhal açılmada və ya masaya əlavə ediləndə götürülür.",
                )}
              </small>
            </div>
          )}
          <div className="ok-table" aria-label={t("Masadakı perlər")}>
            <h2>{t("Masadakı perlər")}</h2>
            {!s.table.length && (
              <p className="table-note">{t("Hələ heç kim açılmayıb.")}</p>
            )}
            {s.table.map((m, i) => (
              <div className="ok-meld" key={i}>
                <small>
                  {name(m.owner)} ·{" "}
                  {t(m.type === "pair" ? "Cüt" : "Per")}
                </small>
                <div className="ok-meld-tiles">
                  {m.ids.map((id, j) => (
                    <button
                      key={id}
                      data-ok-drop={
                        okeyTile(id, s.indicator).wild
                          ? `replace:${i}:${j}`
                          : undefined
                      }
                      disabled={
                        !canLay ||
                        selected.length !== 1 ||
                        !okeyTile(id, s.indicator).wild
                      }
                      aria-label={`${tileLabel(id)} · ${t("Okeyi dəyiş")}`}
                      onClick={() =>
                        void move({
                          kind: "replace",
                          tile: selected[0],
                          meld: i,
                          position: j,
                        })
                      }
                    >
                      {tile(id, true, m.faces[j])}
                    </button>
                  ))}
                </div>
                {m.type !== "pair" && (
                  <div className="ok-extend">
                    <button
                      data-ok-drop={`extend:${i}:left`}
                      disabled={
                        !canLay || selected.length !== 1 || draft.length > 0
                      }
                      onClick={() =>
                        void move({
                          kind: "extend",
                          tile: selected[0],
                          meld: i,
                          side: "left",
                        })
                      }
                    >
                      {t(m.type === "run" ? "Sola əlavə et" : "Əlavə et")}
                    </button>
                    {m.type === "run" && (
                      <button
                        data-ok-drop={`extend:${i}:right`}
                        disabled={
                          !canLay || selected.length !== 1 || draft.length > 0
                        }
                        onClick={() =>
                          void move({
                            kind: "extend",
                            tile: selected[0],
                            meld: i,
                            side: "right",
                          })
                        }
                      >
                        {t("Sağa əlavə et")}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="ok-rack-heading">
            <h2>
              {t("Daşların")} ({s.hand.length})
            </h2>
            <button
              className="button button-light"
              onClick={() => {
                setRackOrder([]);
                setSort(sort === "color" ? "number" : "color");
              }}
            >
              {t(sort === "color" ? "Rəqəmə görə sırala" : "Rəngə görə sırala")}
            </button>
          </div>
          <div
            className="ok-rack"
            aria-label={t("Daşların")}
            aria-busy={a.busy}
          >
            {ordered.map((id) => (
              <button
                key={id}
                data-ok-drop={`rack:${id}`}
                aria-label={tileLabel(id)}
                aria-pressed={selected.includes(id)}
                className={`${selected.includes(id) ? "ok-selected" : ""} ${pending.includes(id) ? "ok-pending" : ""}`}
                disabled={!enabled || pending.includes(id)}
                {...handlers(
                  id,
                  () =>
                    canLay &&
                    setSelected(
                      selected.includes(id)
                        ? selected.filter((v) => v !== id)
                        : [...selected, id],
                    ),
                )}
              >
                {tile(id)}
              </button>
            ))}
          </div>
          {drag &&
            createPortal(
              <span
                className="okey-piece-ghost"
                aria-hidden="true"
                style={{ left: drag.x, top: drag.y }}
              >
                {tile(drag.piece)}
              </span>,
              document.body,
            )}
          {canLay && (
            <>
              <div className="table-actions">
                <button
                  className="button button-light"
                  disabled={selected.length < 2}
                  onClick={addDraft}
                >
                  {t("Perə ayır")}
                </button>
                <button
                  data-ok-drop="discard"
                  className={`button ${drag && canLay && !draft.length ? "ok-discard-target" : ""}`}
                  disabled={selected.length !== 1 || draft.length > 0}
                  onClick={() =>
                    void move({ kind: "discard", tile: selected[0] })
                  }
                >
                  {t("Seçilən daşı at")}
                </button>
                <button
                  className="button button-light"
                  onClick={() => suggest(s.opened[0] === "pairs")}
                >
                  {t("Perləri təklif et")}
                </button>
                {!s.opened[0] && (
                  <button
                    className="button button-light"
                    onClick={() => suggest(true)}
                  >
                    {t("Cütləri təklif et")}
                  </button>
                )}
              </div>
              {draft.length > 0 && (
                <div className="ok-draft">
                  <strong>
                    {pairRoute
                      ? `${groups.length}/5 ${t("Cüt")}`
                      : `${points}/101 ${t("xal")}`}
                  </strong>
                  {draft.map((g, i) => (
                    <button
                      key={i}
                      className="ok-draft-group"
                      aria-label={t("Peri geri qaytar")}
                      onClick={() => setDraft(draft.filter((_, j) => j !== i))}
                    >
                      {g.map((id) => (
                        <span key={id}>{tile(id, true)}</span>
                      ))}
                      <b>×</b>
                    </button>
                  ))}
                  <div className="table-actions">
                    <button
                      className="button"
                      disabled={
                        !openingReady || pending.length >= s.hand.length
                      }
                      onClick={() => void move({ kind: "meld", groups: draft })}
                    >
                      {t("Masaya aç")}
                    </button>
                    <button className="button button-light" onClick={clear}>
                      {t("Seçimi təmizlə")}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          {s.revealed && (
            <details>
              <summary>{t("Əl bitdi: botların daşları")}</summary>
              {s.revealed.slice(1).map((h, i) => (
                <div className="ok-reveal" key={i}>
                  {name(i + 1)}
                  {h.map((id) => (
                    <span key={id}>{tile(id, true)}</span>
                  ))}
                </div>
              ))}
            </details>
          )}
        </>
      )}
      <button
        className="button button-light"
        disabled={!a.ready || a.busy || (reward && !a.offer)}
        onClick={() => {
          a.reset();
          setViewing(null);
          setRackOrder([]);
          clear();
        }}
      >
        {t(s ? "Yenidən" : "Sıfırdan başla")}
      </button>
      {a.uncertain && (
        <button
          className="button button-light"
          disabled={a.busy}
          onClick={() => {
            clear();
            void a.sync();
          }}
        >
          {t("Vəziyyəti yenilə")}
        </button>
      )}
      {reward && <RewardWallet refresh={a.view?.award ? 1 : 0} />}
    </section>
  );
}
