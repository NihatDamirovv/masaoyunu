import { Brain, Coffee, Flower2, Leaf, Sparkles, Timer, Zap } from "lucide-react";
import type { Game } from "@/lib/catalog";

export function MarkShape({ mark }: { mark: "X" | "O" }) {
  return (
    <span aria-hidden="true" className={`mark mark-${mark.toLowerCase()}`} />
  );
}

export function GameArt({ kind }: { kind: Game["artwork"] }) {
  return (
    <div className={`game-art art-${kind}`} aria-hidden="true">
      <span className="art-orbit orbit-one" />
      <span className="art-orbit orbit-two" />
      {kind === "ten-seconds" && <div className="gc-timer"><Timer size={46} /><b>10.00</b></div>}
      {kind === "checkers"&&<div className="draughts-art">{Array.from({length:16},(_,i)=><span key={i} className={(Math.floor(i/4)+i%4)%2?"dark":"light"}>{[1,3,4].includes(i)?"●":[9,12,14].includes(i)?"○":""}</span>)}</div>}
      {kind === "okey"&&<div className="ok-art"><span>10</span><span>11</span><span>12</span></div>}
      {kind === "narde"&&<div className="nd-art"><span>⚄</span><i/><i/><span>⚂</span></div>}
      {kind === "reversi"&&<div className="rv-art"><i/><i/><i/><i/></div>}
      {kind === "mines"&&<div className="trio-art">⚑<b>1 2 ✹</b></div>}
      {kind === "lights"&&<div className="trio-art">☀<b>◉ ◌ ◉</b></div>}
      {kind === "code"&&<div className="trio-art">?<b>2 4 0 1</b></div>}
      {kind === "who"&&<div className="who-art"><span>?</span><i>✦</i><i>✧</i></div>}
      {kind === "domino"&&<div className="dom-art"><span>⚂<hr/>⚅</span><span>⚄<hr/>⚁</span></div>}
      {kind === "solitaire"&&<div className="sol-art"><span>A♥</span><span>K♠</span></div>}
      {kind === "chess"&&<div className="draughts-art">{["♜","♞","♝","♚","♟","♟","♟","♟","","♙","","♙","♖","♘","♗","♔"].map((p,i)=><span key={i} className={(Math.floor(i/4)+i%4)%2?"dark":"light"}>{p}</span>)}</div>}
      {kind === "naval"&&<div className="naval-art"><span>⚓</span><i/><i/><i/></div>}
      {kind === "sliding"&&<div className="slide-art">{[1,2,3,4,0,5,7,8,6].map((n,i)=><span key={i} style={{opacity:n?1:0}}>{n}</span>)}</div>}
      {kind === "hangman"&&<div className="hang-art">A <span>?</span> Z</div>}
      {kind === "block" && <div className="block-art">{Array.from({length:16},(_,i)=><i key={i} style={{opacity:[0,1,4,8,10,11,14,15].includes(i)?1:0.12}}/>)}</div>}
      {kind === "xo" && (
        <div className="art-xo">
          <MarkShape mark="X" />
          <MarkShape mark="O" />
          <span className="tiny-spark">✦</span>
        </div>
      )}
      {kind === "2048" && (
        <div className="number-tiles">
          <span>8</span>
          <span>16</span>
          <span>2048</span>
        </div>
      )}
      {kind === "memory" && (
        <div className="memory-cards">
          <span className="memory-back">✦</span>
          <span>
            <Flower2 size={40} strokeWidth={1.6} />
          </span>
          <span>
            <Flower2 size={40} strokeWidth={1.6} />
          </span>
        </div>
      )}
      {kind === "connect" && (
        <div className="connect-board">
          {Array.from({ length: 20 }, (_, i) => (
            <span
              key={i}
              className={
                [6, 11, 16, 17, 18].includes(i)
                  ? "yellow-disc"
                  : [8, 12, 13, 14, 19].includes(i)
                    ? "green-disc"
                    : ""
              }
            />
          ))}
        </div>
      )}
      {kind === "quiz" && (
        <div className="quiz-art">
          <span className="quiz-spark">
            <Zap size={28} fill="currentColor" />
          </span>
          <span className="quiz-question">?</span>
          <span className="quiz-spark small">
            <Sparkles size={25} />
          </span>
        </div>
      )}
      {kind === "sudoku" && (
        <div className="sudoku-board">
          {[1, "", 3, "", 5, "", 7, "", 9].map((n, i) => (
            <span key={i}>{n}</span>
          ))}
        </div>
      )}
    </div>
  );
}

export const categoryIcons = {
  all: Sparkles,
  friends: Coffee,
  logic: Brain,
  solo: Leaf,
};
