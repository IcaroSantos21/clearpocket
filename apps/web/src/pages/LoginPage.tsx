import { loginRequestSchema } from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { AuthPage } from "../components/auth/AuthPage";
import styles from "../components/auth/AuthPage.module.css";
import { CredentialsForm } from "../components/auth/CredentialsForm";
import { login } from "../lib/auth-api";
import { startSession } from "../lib/session";

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (user) => {
      startSession(queryClient, user);
      return navigate("/", { replace: true });
    },
  });

  return (
    <AuthPage title={t("auth.login.title")}>
      <CredentialsForm
        schema={loginRequestSchema}
        submitLabel={t("auth.login.submit")}
        isPending={mutation.isPending}
        error={mutation.error}
        onSubmit={(credentials) => mutation.mutate(credentials)}
      />
      <p className={styles.switch}>
        {t("auth.login.signUpPrompt")} <Link to="/signup">{t("auth.login.signUpLink")}</Link>
      </p>
    </AuthPage>
  );
}
