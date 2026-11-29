import type { ComponentProps } from "react";
import styles from "./Badge.module.css";

type BadgeTone = "neutral" | "positive" | "negative" | "warning";

interface BadgeProps extends ComponentProps<"span"> {
  tone?: BadgeTone;
}

export function Badge({ tone = "neutral", className, ...props }: BadgeProps) {
  const classes = [styles.badge, styles[tone], className].filter(Boolean).join(" ");
  return <span className={classes} {...props} />;
}
