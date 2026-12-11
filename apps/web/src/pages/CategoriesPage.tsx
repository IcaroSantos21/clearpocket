import {
  CATEGORY_NAME_MAX_LENGTH,
  createCategoryRequestSchema,
  type UpdateCategoryRequest,
} from "@clearpocket/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import styles from "../components/categories/Categories.module.css";
import {
  categoriesKey,
  useCategories,
  useCategoryName,
} from "../components/categories/use-categories";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { ApiError } from "../lib/api-client";
import { createCategory, updateCategory, type Category } from "../lib/categories-api";
import { errorKey } from "../lib/error-key";

const messageKey = (error: unknown) =>
  error instanceof ApiError && error.code === "CONFLICT"
    ? ("categories.errors.duplicate" as const)
    : errorKey(error);

/** The name typed, or `null` when there is none. */
const parseName = (name: string) => createCategoryRequestSchema.safeParse({ name }).data?.name;

export function CategoriesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const categoryName = useCategoryName();
  const { data, error, refetch } = useCategories();
  const [renaming, setRenaming] = useState<string | null>(null);

  const reload = () => queryClient.invalidateQueries({ queryKey: categoriesKey });
  const update = useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: UpdateCategoryRequest }) =>
      updateCategory(id, changes),
    onSuccess: async () => {
      await reload();
      setRenaming(null);
    },
  });

  const system = data?.filter((category) => category.key) ?? [];
  const custom = data?.filter((category) => !category.key && !category.archivedAt) ?? [];
  const archived = data?.filter((category) => category.archivedAt) ?? [];

  const archive = (category: Category, isArchived: boolean) => (
    <Button
      variant="ghost"
      aria-label={t(isArchived ? "categories.archiveName" : "categories.restoreName", {
        name: category.name,
      })}
      disabled={update.isPending}
      onClick={() => update.mutate({ id: category.id, changes: { archived: isArchived } })}
    >
      {t(isArchived ? "categories.archive" : "categories.restore")}
    </Button>
  );

  return (
    <section className="stack">
      <div className="page-heading">
        <h1>{t("categories.title")}</h1>
      </div>
      <CreateCategory onCreated={reload} />

      {error ? (
        <div className="stack">
          <p role="alert" className={styles.alert}>
            {t(errorKey(error))}
          </p>
          <div>
            <Button variant="secondary" onClick={() => void refetch()}>
              {t("common.retry")}
            </Button>
          </div>
        </div>
      ) : null}
      {update.error ? (
        <p role="alert" className={styles.alert}>
          {t(messageKey(update.error))}
        </p>
      ) : null}
      {!data && !error ? <p role="status">{t("common.loading")}</p> : null}

      {data ? (
        <div className={styles.grid}>
          <Section id="custom" title={t("categories.custom")} empty={t("categories.noCustom")}>
            {custom.map((category) => (
              <li key={category.id} className={styles.item}>
                {renaming === category.id ? (
                  <RenameForm
                    category={category}
                    isPending={update.isPending}
                    onCancel={() => setRenaming(null)}
                    onSave={(name) => update.mutate({ id: category.id, changes: { name } })}
                  />
                ) : (
                  <>
                    <span className={styles.name}>{category.name}</span>
                    <Button
                      variant="ghost"
                      aria-label={t("categories.renameName", { name: category.name })}
                      onClick={() => setRenaming(category.id)}
                    >
                      {t("categories.rename")}
                    </Button>
                    {archive(category, true)}
                  </>
                )}
              </li>
            ))}
          </Section>
          <Section id="system" title={t("categories.default")}>
            {system.map((category) => (
              <li key={category.id} className={styles.item}>
                <span className={styles.name}>{categoryName(category)}</span>
              </li>
            ))}
          </Section>
          <Section
            id="archived"
            title={t("categories.archived")}
            empty={t("categories.noArchived")}
          >
            {archived.map((category) => (
              <li key={category.id} className={styles.item}>
                <span className={styles.name}>{category.name}</span>
                {archive(category, false)}
              </li>
            ))}
          </Section>
        </div>
      ) : null}
    </section>
  );
}

interface SectionProps {
  id: string;
  title: string;
  empty?: string;
  children: ReactNode[];
}

function Section({ id, title, empty, children }: SectionProps) {
  return (
    <section aria-labelledby={`categories-${id}`}>
      <Card className={styles.card}>
        <h2 id={`categories-${id}`} className={styles.heading}>
          {title}
        </h2>
        {children.length ? <ul className={styles.list}>{children}</ul> : <p>{empty}</p>}
      </Card>
    </section>
  );
}

function CreateCategory({ onCreated }: { onCreated: () => Promise<void> }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [isMissing, setMissing] = useState(false);
  const mutation = useMutation({
    mutationFn: createCategory,
    onSuccess: async () => {
      await onCreated();
      setName("");
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseName(name);
    setMissing(!parsed);
    if (parsed && !mutation.isPending) mutation.mutate({ name: parsed });
  };

  return (
    <Card className="stack">
      {mutation.error ? (
        <p role="alert" className={styles.alert}>
          {t(messageKey(mutation.error))}
        </p>
      ) : null}
      <form noValidate className={styles.create} onSubmit={submit}>
        <Input
          label={t("categories.newName")}
          value={name}
          maxLength={CATEGORY_NAME_MAX_LENGTH}
          error={isMissing ? t("categories.errors.name") : undefined}
          onChange={(event) => setName(event.target.value)}
        />
        <Button type="submit" disabled={mutation.isPending}>
          {t("categories.add")}
        </Button>
      </form>
    </Card>
  );
}

interface RenameFormProps {
  category: Category;
  isPending: boolean;
  onSave: (name: string) => void;
  onCancel: () => void;
}

function RenameForm({ category, isPending, onSave, onCancel }: RenameFormProps) {
  const { t } = useTranslation();
  const [name, setName] = useState(category.name ?? "");
  const [isMissing, setMissing] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseName(name);
    setMissing(!parsed);
    if (parsed) onSave(parsed);
  };

  return (
    <form noValidate className={styles.rename} onSubmit={submit}>
      <Input
        autoFocus
        label={t("categories.nameOf", { name: category.name })}
        value={name}
        maxLength={CATEGORY_NAME_MAX_LENGTH}
        error={isMissing ? t("categories.errors.name") : undefined}
        onChange={(event) => setName(event.target.value)}
      />
      <Button type="submit" disabled={isPending}>
        {t("common.save")}
      </Button>
      <Button variant="secondary" onClick={onCancel}>
        {t("common.cancel")}
      </Button>
    </form>
  );
}
