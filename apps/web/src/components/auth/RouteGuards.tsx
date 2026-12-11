import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, Outlet } from "react-router";
import { errorKey } from "../../lib/error-key";
import { useSession } from "../../lib/session";
import { Button } from "../ui/Button";

function Checking() {
  const { t } = useTranslation();
  return <p role="status">{t("auth.session.checking")}</p>;
}

/** Lets only a logged-in user through. */
export function RequireAuth() {
  const { t, i18n } = useTranslation();
  const session = useSession();
  const locale = session.data?.locale;

  // The language saved in the profile wins over the one of this browser.
  useEffect(() => {
    if (locale) void i18n.changeLanguage(locale);
  }, [locale, i18n]);

  if (session.data) return <Outlet />;
  if (session.data === null) return <Navigate to="/login" replace />;
  if (session.isFetching) return <Checking />;

  return (
    <main className="stack">
      <p role="alert">{t(errorKey(session.error))}</p>
      <div>
        <Button onClick={() => void session.refetch()}>{t("common.retry")}</Button>
      </div>
    </main>
  );
}

/** Login and sign up: a logged-in user has no use for them. They still show if the check fails. */
export function GuestOnly() {
  const session = useSession();

  if (session.data) return <Navigate to="/" replace />;
  // Only the first check hides the form: a later one must not discard what was typed.
  if (!session.isFetched) return <Checking />;
  return <Outlet />;
}
