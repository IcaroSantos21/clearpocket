import { registerRequestSchema } from "@clearpocket/shared";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { AuthPage } from "../components/auth/AuthPage";
import { CredentialsForm } from "../components/auth/CredentialsForm";
import { register } from "../lib/auth-api";

export function SignUpPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: register,
    onSuccess: () => navigate("/", { replace: true }),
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
