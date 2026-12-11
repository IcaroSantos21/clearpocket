import { MAX_AMOUNT_CENTS } from "@clearpocket/shared";
import type { ComponentProps } from "react";
import { useFormatters } from "../../i18n/use-formatters";
import { Input } from "./Input";

type InputProps = ComponentProps<typeof Input>;

interface MoneyInputProps extends Omit<InputProps, "value" | "onChange" | "type"> {
  /** In cents. Zero shows as an empty field. */
  value: number;
  onChange: (amountCents: number) => void;
  currency: string;
}

/** Digits fill the amount from the cents up, so there is no decimal separator to get wrong. */
export function MoneyInput({ value, onChange, currency, ...props }: MoneyInputProps) {
  const { money } = useFormatters();

  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value ? money(value, currency) : ""}
      onChange={(event) => {
        const amountCents = Number(event.target.value.replace(/\D/g, ""));
        if (amountCents <= MAX_AMOUNT_CENTS) onChange(amountCents);
      }}
    />
  );
}
