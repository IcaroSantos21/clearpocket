import { registerRequestSchema } from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { AuthPage } from "../components/auth/AuthPage";
import { CredentialsForm } from "../components/auth/CredentialsForm";
import { register } from "../lib/auth-api";
import { startSession } from "../lib/session";

export function SignUpPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: register,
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
      <Link to="/login">{t("auth.signUp.loginLink")}</Link>
    </AuthPage>
  );
}
