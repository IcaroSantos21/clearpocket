import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { MoneyInput } from "./MoneyInput";

const setup = () => {
  const onChange = vi.fn();
  function Controlled() {
    const [cents, setCents] = useState(0);
    return (
      <MoneyInput
        label="Amount"
        currency="BRL"
        value={cents}
        onChange={(next) => {
          setCents(next);
          onChange(next);
        }}
      />
    );
  }
  render(<Controlled />);
  return {
    onChange,
    actor: userEvent.setup(),
    input: screen.getByLabelText<HTMLInputElement>("Amount"),
  };
};

describe("MoneyInput", () => {
  it("reads the digits typed as cents and shows them as money", async () => {
    const { actor, input, onChange } = setup();

    await actor.type(input, "4590");

    expect(onChange).toHaveBeenLastCalledWith(4590);
    expect(input.value).toBe("R$45.90");
  });

  it("drops the last digit on backspace and empties at zero", async () => {
    const { actor, input, onChange } = setup();
    await actor.type(input, "45");

    await actor.type(input, "{Backspace}");
    expect(onChange).toHaveBeenLastCalledWith(4);

    await actor.type(input, "{Backspace}");
    expect(onChange).toHaveBeenLastCalledWith(0);
    expect(input.value).toBe("");
  });

  it("ignores letters, signs and anything past the largest amount", async () => {
    const { actor, input, onChange } = setup();

    await actor.type(input, "-1a,5");
    expect(onChange).toHaveBeenLastCalledWith(15);

    await actor.clear(input);
    await actor.type(input, "99999999999");
    expect(onChange).toHaveBeenLastCalledWith(999_999_999);
  });
});
