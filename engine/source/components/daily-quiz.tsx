"use client";
import { useEffect, useState } from "react";
import { CalendarDays, Check, Share2, X } from "lucide-react";
import { dailyKey, dailyQuestions } from "@/lib/games/daily-quiz";
import { usePreferences } from "./preferences";
import { GameVictory } from "./game-victory";
import "./new-games.css";

const recordKey = (key: string) => "masaoyunu:daily-quiz:v1:" + key;
function readAnswers(key: string): number[] {
  try {
    const result = JSON.parse(localStorage.getItem(recordKey(key)) ?? "[]");
    return Array.isArray(result) &&
      result.length <= 5 &&
      result.every(
        (answer) => Number.isInteger(answer) && answer >= 0 && answer < 4,
      )
      ? result
      : [];
  } catch {
    return [];
  }
}

export function DailyQuiz({ initialDay }: { initialDay: string }) {
  const [day, setDay] = useState(initialDay);
  useEffect(() => {
    const refresh = () => setDay(dailyKey());
    const timer = setInterval(refresh, 15_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return <QuizOfDay key={day} day={day} />;
}

function QuizOfDay({ day }: { day: string }) {
  const { t } = usePreferences();
  const questions = dailyQuestions(day);
  const [answers, setAnswers] = useState<number[]>([]);
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const [freshFinish, setFreshFinish] = useState(false);
  const [shareText, setShareText] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const saved = readAnswers(day);
    setAnswers(saved);
    setIndex(saved.length);
    setReady(true);
  }, [day]);
  const current = questions[index];
  const score = questions.filter(
    (question, i) => question.correct === answers[i],
  ).length;
  const done = index >= questions.length;
  const date = day.split("-").reverse().join(".");
  function choose(value: number) {
    if (!ready || !current || answers[index] !== undefined) return;
    const next = [...answers, value];
    setAnswers(next);
    try {
      localStorage.setItem(recordKey(day), JSON.stringify(next));
    } catch {}
  }
  async function share() {
    const text = t("Günün testində {0}/{1} topladım. Sən də yoxla!", [
      score,
      questions.length,
    ]);
    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setNotice(t("Nəticə kopyalandı."));
    } catch {
      setShareText(text);
    }
  }
  return (
    <section className="daily-page">
      <GameVictory
        message={
          freshFinish &&
          done &&
          score === questions.length &&
          t("Bütün cavablar doğrudur!")
        }
      />
      <header>
        <div>
          <CalendarDays size={17} aria-hidden="true" /> <time dateTime={day}>{date}</time>
        </div>
        <h1>{t("Günün testi")}</h1>
      </header>
      <ol className="daily-progress" aria-label={t("Suallar")}>
        {questions.map((item, i) => (
          <li
            key={i}
            data-answer={
              answers[i] === undefined
                ? undefined
                : answers[i] === item.correct
                  ? "right"
                  : "wrong"
            }
            aria-current={i === index ? "step" : undefined}
          >
            {i + 1}
          </li>
        ))}
      </ol>
      {!ready ? (
        <p>{t("Yüklənir…")}</p>
      ) : done ? (
        <div className="daily-card daily-score">
          <h2>{t("Nəticən")}</h2>
          <strong>
            {score}/{questions.length}
          </strong>
          <button
            type="button"
            className="button button-primary"
            onClick={share}
          >
            <Share2 size={17} /> {t("Nəticəni paylaş")}
          </button>
          {notice && <p role="status">{notice}</p>}
          {shareText && (
            <textarea
              aria-label={t("Nəticəni paylaş")}
              readOnly
              value={shareText}
              onFocus={(event) => event.currentTarget.select()}
            />
          )}
        </div>
      ) : (
        <div className="daily-card">
          <h2>{t(current.prompt)}</h2>
          <div className="daily-options">
            {current.options.map((option, choice) => {
              const checked = answers[index] !== undefined;
              const correct = checked && current.correct === choice;
              const wrong = checked && !correct && answers[index] === choice;
              return (
                <button
                  key={choice}
                  type="button"
                  className="button button-light"
                  disabled={checked}
                  data-result={correct ? "right" : wrong ? "wrong" : undefined}
                  onClick={() => choose(choice)}
                >
                  {t(option)}{" "}
                  {correct ? (
                    <Check size={17} />
                  ) : wrong ? (
                    <X size={17} />
                  ) : null}
                </button>
              );
            })}
          </div>
          {answers[index] !== undefined && (
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                setFreshFinish(index + 1 === questions.length);
                setIndex(index + 1);
              }}
            >
              {t(
                index + 1 === questions.length
                  ? "Nəticəyə bax"
                  : "Növbəti sual",
              )}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
