import type { CategorySpending } from "@clearpocket/shared";
import { useTranslation } from "react-i18next";
import {
  LabelList,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
} from "recharts";
import { useFormatters } from "../../i18n/use-formatters";
import { useCategories, useCategoryName } from "../categories/use-categories";
import styles from "./Charts.module.css";

interface Props {
  categories: CategorySpending[];
  currency: string | undefined;
}

/** Arcs the chart can show and still be told apart; what comes after is added up. */
const RINGS = 5;

export function CategoryChart({ categories, currency }: Props) {
  const { t } = useTranslation();
  const { money } = useFormatters();
  const known = useCategories();
  const categoryName = useCategoryName();
  const total = categories.reduce((sum, item) => sum + item.spentCents, 0);

  const named = categories.length > RINGS ? categories.slice(0, RINGS - 1) : categories;
  const rest = categories.slice(named.length);
  const slices = [
    ...named.map((item, index) => ({
      key: item.categoryId,
      name: categoryName(known.data?.find((category) => category.id === item.categoryId)),
      cents: item.spentCents,
      color: `var(--color-chart-${index + 1})`,
    })),
    ...(rest.length
      ? [
          {
            key: "rest",
            name: t("dashboard.charts.otherCategories"),
            cents: rest.reduce((sum, item) => sum + item.spentCents, 0),
            color: "var(--color-chart-rest)",
          },
        ]
      : []),
  ].map((slice, index) => ({
    ...slice,
    // The number ties an arc to its line in the list without relying on color.
    rank: index + 1,
    percent: Math.round((slice.cents * 100) / total),
    fill: slice.color,
  }));

  return (
    <>
      <div className={styles.rings} aria-hidden="true">
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 220, height: 220 }}
        >
          {/* The first row is drawn innermost, so the largest goes last to sit outside. */}
          <RadialBarChart
            data={[...slices].reverse()}
            innerRadius="22%"
            outerRadius="100%"
            startAngle={90}
            endAngle={-270}
            barCategoryGap={2}
            accessibilityLayer={false}
          >
            <PolarAngleAxis type="number" domain={[0, total]} tick={false} axisLine={false} />
            <RadialBar
              dataKey="cents"
              cornerRadius={8}
              background={{ fill: "var(--color-field)" }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="rank"
                position="insideStart"
                fill="var(--color-on-accent)"
                fontSize={11}
                fontWeight={700}
              />
            </RadialBar>
          </RadialBarChart>
        </ResponsiveContainer>
      </div>

      <ol className={styles.ranking}>
        {slices.map((slice) => (
          <li key={slice.key}>
            <span className={styles.rank} style={{ background: slice.color }}>
              {slice.rank}
            </span>
            <span className={styles.name}>{slice.name}</span>
            <span className={`num ${styles.percent}`}>{slice.percent}%</span>
            <span className={`num ${styles.value}`}>{money(slice.cents, currency)}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
