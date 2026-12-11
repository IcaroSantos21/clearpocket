import { zodResolver } from "@hookform/resolvers/zod";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, type LoginRequest } from "@clearpocket/shared";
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
        type="password"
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
