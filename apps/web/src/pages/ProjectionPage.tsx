import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { QueryState } from "../components/dashboard/QueryState";
import { Assumptions } from "../components/projection/Assumptions";
import { ProjectionCard } from "../components/projection/ProjectionCard";
import styles from "../components/projection/Projection.module.css";
import { today } from "../lib/calendar";
import { getProjection } from "../lib/projection-api";

const WINDOWS = [30, 60, 90] as const;

export function ProjectionPage() {
  const { t } = useTranslation();
  // The window lives in the address, so reload and back keep it.
  const [params, setParams] = useSearchParams();
  const days = WINDOWS.find((value) => String(value) === params.get("days")) ?? WINDOWS[0];
  const date = today();
  const query = useQuery({
    queryKey: ["projection", date, days],
    queryFn: () => getProjection(date, days),
    // Other screens change these numbers, so coming back always asks again.
    staleTime: 0,
  });

  return (
    <section className="stack">
      <div className="page-heading">
        <h1>{t("projection.title")}</h1>
        <fieldset className={styles.windows}>
          <legend className="visually-hidden">{t("projection.window")}</legend>
          {WINDOWS.map((value) => (
            <label key={value} className={styles.option}>
              <input
                type="radio"
                name="days"
                className="visually-hidden"
                checked={value === days}
                onChange={() => setParams({ days: String(value) }, { replace: true })}
              />
              {t("projection.days", { count: value })}
            </label>
          ))}
        </fieldset>
      </div>

      <QueryState query={query}>
        {(projection) => (
          <div className={styles.layout}>
            <ProjectionCard projection={projection} />
            <Assumptions assumptions={projection.assumptions} />
          </div>
        )}
      </QueryState>
    </section>
  );
}
