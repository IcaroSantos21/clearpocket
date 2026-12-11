import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { logout } from "../../lib/auth-api";
import { errorKey } from "../../lib/error-key";
import { endSession } from "../../lib/session";
import { Button } from "../ui/Button";

export function LogoutButton() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // The route guard redirects once the session is gone.
  const mutation = useMutation({ mutationFn: logout, onSuccess: () => endSession(queryClient) });

  return (
    <>
      {mutation.error ? <span role="alert">{t(errorKey(mutation.error))}</span> : null}
      <Button variant="secondary" disabled={mutation.isPending} onClick={() => mutation.mutate()}>
        {t("auth.logout")}
      </Button>
    </>
  );
}
