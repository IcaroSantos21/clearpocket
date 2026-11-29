import type { ComponentProps } from "react";
import styles from "./Card.module.css";

export function Card({ className, ...props }: ComponentProps<"div">) {
  const classes = [styles.card, className].filter(Boolean).join(" ");
  return <div className={classes} {...props} />;
}
