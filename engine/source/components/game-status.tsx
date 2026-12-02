import type { ReactNode } from "react";
/** Shared live region: announcing results never unmounts the game board. */
export function GameStatus({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  return (
    <div
      className={className}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {children}
    </div>
  );
}
