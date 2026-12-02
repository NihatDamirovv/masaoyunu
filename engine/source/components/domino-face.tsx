const dots = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];
export function DominoFace({ a, b }: { a: number; b: number }) {
  return (
    <span className="dom-face" aria-hidden="true">
      {[a, b].map((n, k) => (
        <span className="dom-half" key={k}>
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} className={dots[n].includes(i) ? "dot" : ""} />
          ))}
        </span>
      ))}
    </span>
  );
}
