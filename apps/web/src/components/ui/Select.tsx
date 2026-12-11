import { useId, type ComponentProps } from "react";
import styles from "./Input.module.css";

interface SelectProps extends ComponentProps<"select"> {
  label: string;
  error?: string;
}

export function Select({ label, error, id, className, ...props }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;
  const classes = [styles.field, className].filter(Boolean).join(" ");

  return (
    <div className={classes}>
      <label htmlFor={selectId} className={styles.label}>
        {label}
      </label>
      <select
        id={selectId}
        className={styles.input}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...props}
      />
      {error ? (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
