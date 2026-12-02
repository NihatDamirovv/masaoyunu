"use client";
import { useId, type CSSProperties } from "react";

export function SetupSlider({
  label,
  options,
  value,
  onChange,
  tones,
  disabled = false,
  disabledOptions = [],
}: {
  label: string;
  options: readonly string[];
  value: number;
  onChange: (value: number) => void;
  tones?: readonly string[];
  disabled?: boolean;
  disabledOptions?: readonly number[];
}) {
  const id = useId();
  function select(index: number) {
    if (!disabled && !disabledOptions.includes(index) && index !== value)
      onChange(index);
  }
  return (
    <div
      className="m-option-slider"
      style={
        {
          "--difficulty": tones?.[value] ?? "var(--cover-accent, #74b587)",
          "--level": `${(100 * value) / Math.max(1, options.length - 1)}%`,
          "--option-count": options.length,
        } as CSSProperties
      }
    >
      <span className="m-caption" id={id}>
        {label}
      </span>
      <div className="m-option-current" aria-hidden="true">
        {options.map((option, i) => (
          <span key={option} className={value === i ? "is-current" : ""}>
            {option}
          </span>
        ))}
      </div>
      <div className="m-smooth-slider">
        <div className="m-slider-rail" aria-hidden="true">
          <span className="m-slider-fill" />
          <span className="m-slider-knob" />
        </div>
        <input
          type="range"
          min={0}
          max={options.length - 1}
          step={1}
          value={value}
          disabled={disabled || options.length - disabledOptions.length < 2}
          aria-labelledby={id}
          aria-valuetext={options[value]}
          onChange={(e) => select(Number(e.target.value))}
        />
      </div>
      <div className="m-level-labels">
        {options.map((option, i) => (
          <button
            type="button"
            key={option}
            aria-pressed={value === i}
            disabled={disabled || disabledOptions.includes(i)}
            onClick={() => select(i)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
