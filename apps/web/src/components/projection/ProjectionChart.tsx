import type { Projection, ProjectionDay } from "@clearpocket/shared";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useFormatters } from "../../i18n/use-formatters";
import styles from "../dashboard/Charts.module.css";

interface Props {
  projection: Projection;
  currency: string | undefined;
}

const tick = { fill: "var(--color-text-muted)", fontSize: 12 };

export function ProjectionChart({ projection, currency }: Props) {
  const { date, signedMoney, compactNumber } = useFormatters();
  const { series, firstNegativeDate } = projection;
  const negative = series.find((day) => day.date === firstNegativeDate);

  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 280 }}>
      <LineChart data={series} margin={{ top: 8, right: 8 }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--color-border)" />
        <XAxis
          dataKey="date"
          tickFormatter={date}
          minTickGap={24}
          tickLine={false}
          axisLine={false}
          tick={tick}
        />
        <YAxis
          width={52}
          tickFormatter={(cents: number) => compactNumber(cents / 100)}
          tickLine={false}
          axisLine={false}
          tick={tick}
        />
        <ReferenceLine y={0} stroke="var(--color-border-strong)" />
        <Tooltip
          content={({ active, payload }) => {
            const day = payload?.[0]?.payload as ProjectionDay | undefined;
            if (!active || !day) return null;
            return (
              <div className={styles.tooltip}>
                <strong>{date(day.date)}</strong>
                <span>{signedMoney(day.balanceCents, currency)}</span>
              </div>
            );
          }}
        />
        {negative ? (
          <ReferenceLine x={negative.date} stroke="var(--color-negative)" strokeDasharray="4 4" />
        ) : null}
        <Line
          // The balance holds until the day something moves it.
          type="stepAfter"
          dataKey="balanceCents"
          stroke="var(--color-chart-income)"
          strokeWidth={2.5}
          dot={false}
          isAnimationActive={false}
        />
        {negative ? (
          <ReferenceDot
            x={negative.date}
            y={negative.balanceCents}
            r={5}
            fill="var(--color-negative)"
            stroke="var(--color-surface)"
          />
        ) : null}
      </LineChart>
    </ResponsiveContainer>
  );
}
