import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

describe("ui/select trigger label", () => {
  it("renders the matched item label, not the raw id, for string values", () => {
    render(
      <Select value="3">
        <SelectTrigger>
          <SelectValue placeholder="Select product…" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="1">Apple — ₹100</SelectItem>
          <SelectItem value="3">Banana — ₹50</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Banana — ₹50");
  });

  it("renders the item label even when the value is a number and items are strings", () => {
    render(
      <Select value={3 as unknown as string}>
        <SelectTrigger>
          <SelectValue placeholder="Select product…" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="1">Apple — ₹100</SelectItem>
          <SelectItem value="3">Banana — ₹50</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Banana — ₹50");
  });

  it("shows the placeholder when no value is selected", () => {
    render(
      <Select value="">
        <SelectTrigger>
          <SelectValue placeholder="Select product…" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="1">Apple — ₹100</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole("combobox")).toHaveTextContent("Select product…");
  });
});