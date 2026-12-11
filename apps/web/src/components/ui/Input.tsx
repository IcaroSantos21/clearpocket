import { useId, type ComponentProps, type ReactNode } from "react";
import styles from "./Input.module.css";

interface InputProps extends ComponentProps<"input"> {
  label: string;
  hint?: string;
  error?: string;
  /** Control shown inside the field, on the right. */
  action?: ReactNode;
}

export function Input({ label, hint, error, action, id, className, ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ");
  const classes = [styles.field, className].filter(Boolean).join(" ");

  return (
    <div className={classes}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <div className={styles.control}>
        <input
          id={inputId}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          {...props}
        />
        {action}
      </div>
      {hint ? (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
