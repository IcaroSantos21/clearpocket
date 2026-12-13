import { useId, type ReactNode } from "react";
import { Link } from "react-router";
import { NavIcon, type NavIconName } from "../layout/NavIcon";
import { Card } from "../ui/Card";
import styles from "./Dashboard.module.css";

interface Props {
  title: string;
  /** The screen with the details, reached from the icon in the corner. */
  to: string;
  linkLabel: string;
  icon: NavIconName;
  className?: string;
  children: ReactNode;
}

export function DashboardCard({ title, to, linkLabel, icon, className, children }: Props) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={className}>
      <Card className={styles.card}>
        <div className={styles.header}>
          <h2 id={id} className={styles.title}>
            {title}
          </h2>
          <Link to={to} className={styles.corner} aria-label={linkLabel} title={linkLabel}>
            <NavIcon name={icon} />
          </Link>
        </div>
        {children}
      </Card>
    </section>
  );
}
