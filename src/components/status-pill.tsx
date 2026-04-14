import type { ReactNode } from "react";

const styles = {
  live: "status-pill status-live",
  next: "status-pill status-next",
  blocked: "status-pill status-blocked",
} as const;

type StatusPillProps = {
  children: ReactNode;
  status: keyof typeof styles;
};

export function StatusPill({ children, status }: StatusPillProps) {
  return <span className={styles[status]}>{children}</span>;
}
