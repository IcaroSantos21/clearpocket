import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, type LoginRequest } from "@clearpocket/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { ZodType } from "zod";
import { errorKey } from "../../lib/error-key";
import { Button } from "../ui/Button";
import { Input } from "../ui/Input";
import styles from "./AuthPage.module.css";

interface CredentialsFormProps {
  schema: ZodType<LoginRequest, LoginRequest>;
  submitLabel: string;
  isNewPassword?: boolean;
  isPending: boolean;
  error: unknown;
  onSubmit: (credentials: LoginRequest) => void;
}

/** Email and password, shared by login and sign up. Messages are translated at render time. */
export function CredentialsForm({
  schema,
  submitLabel,
  isNewPassword = false,
  isPending,
  error,
  onSubmit,
}: CredentialsFormProps) {
  const { t } = useTranslation();
  const [isPasswordVisible, setPasswordVisible] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginRequest>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const passwordError = () => {
    switch (errors.password?.type) {
      case undefined:
        return undefined;
      case "too_big":
        return t("auth.errors.passwordTooLong", { count: PASSWORD_MAX_LENGTH });
      default:
        return isNewPassword
          ? t("auth.errors.passwordTooShort", { count: PASSWORD_MIN_LENGTH })
          : t("auth.errors.passwordRequired");
    }
  };

  return (
    <form className="stack" noValidate onSubmit={handleSubmit(onSubmit)}>
      {error ? (
        <p role="alert" className={styles.alert}>
          {t(errorKey(error))}
        </p>
      ) : null}
      <Input
        label={t("auth.email.label")}
        type="email"
        autoComplete="email"
        error={errors.email ? t("auth.errors.email") : undefined}
        {...register("email")}
      />
      <Input
        label={t("auth.password.label")}
        type={isPasswordVisible ? "text" : "password"}
        action={
          <button
            type="button"
            className={styles.toggle}
            aria-label={t("auth.password.show")}
            aria-pressed={isPasswordVisible}
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            <EyeIcon isOff={isPasswordVisible} />
          </button>
        }
        autoComplete={isNewPassword ? "new-password" : "current-password"}
        hint={isNewPassword ? t("auth.password.hint", { count: PASSWORD_MIN_LENGTH }) : undefined}
        error={passwordError()}
        {...register("password")}
      />
      <Button type="submit" disabled={isPending}>
        {submitLabel}
      </Button>
    </form>
  );
}

function EyeIcon({ isOff }: { isOff: boolean }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {isOff ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}
