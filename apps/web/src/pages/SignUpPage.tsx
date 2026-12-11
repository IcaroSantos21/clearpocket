import { localeSchema, registerRequestSchema, type RegisterRequest } from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { AuthPage } from "../components/auth/AuthPage";
import styles from "../components/auth/AuthPage.module.css";
import { CredentialsForm } from "../components/auth/CredentialsForm";
import { register, updateProfile } from "../lib/auth-api";
import { startSession } from "../lib/session";

export function SignUpPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async (account: RegisterRequest) => {
      const user = await register(account);
      // A new account starts in English; keep the language the person signed up in.
      const locale = localeSchema.parse(i18n.resolvedLanguage);
      if (locale === user.locale) return user;
      // The account already exists, so failing to save a preference must not fail the sign up.
      await updateProfile({ locale }).catch(() => undefined);
      return { ...user, locale };
    },
    onSuccess: (user) => {
      startSession(queryClient, user);
      return navigate("/", { replace: true });
    },
  });

  return (
    <AuthPage title={t("auth.signUp.title")}>
      <CredentialsForm
        schema={registerRequestSchema}
        submitLabel={t("auth.signUp.submit")}
        isNewPassword
        isPending={mutation.isPending}
        error={mutation.error}
        onSubmit={(account) => mutation.mutate(account)}
      />
      <p className={styles.switch}>
        <Link to="/login">{t("auth.signUp.loginLink")}</Link>
      </p>
    </AuthPage>
  );
}
