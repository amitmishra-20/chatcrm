import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Button } from "./button";
import { Badge } from "./badge";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "./card";
import { Checkbox } from "./checkbox";
import { Separator } from "./separator";
import { FieldError } from "./field-error";
import { Label } from "./label";
import { Input } from "./input";
import { Textarea } from "./textarea";
import { PasswordInput } from "./password-input";

describe("Button", () => {
  it("renders with the default variant and size classes", () => {
    render(<Button>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toHaveClass("bg-primary");
    expect(btn).toHaveClass("h-10");
  });

  it("maps variant and size props to classes", () => {
    render(<Button variant="destructive" size="sm">Remove</Button>);
    const btn = screen.getByRole("button", { name: "Remove" });
    expect(btn).toHaveClass("bg-danger-soft");
    expect(btn).toHaveClass("h-[34px]");
  });

  it("merges a custom className", () => {
    render(<Button className="my-own">Go</Button>);
    expect(screen.getByRole("button")).toHaveClass("my-own");
  });

  it("renders as the child element with asChild", () => {
    render(
      <Button asChild>
        <a href="/orders">Linky</a>
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Linky" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveClass("bg-primary");
  });

  it("passes through button props like disabled", () => {
    render(<Button disabled>Save</Button>);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});

describe("Card", () => {
  it("composes the full card layout", () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Orders</CardTitle>
          <CardDescription>Recent</CardDescription>
        </CardHeader>
        <CardContent>content</CardContent>
        <CardFooter>footer</CardFooter>
      </Card>,
    );
    expect(screen.getByText("Orders")).toBeInTheDocument();
    expect(screen.getByText("Recent")).toBeInTheDocument();
    expect(screen.getByText("content")).toBeInTheDocument();
    expect(screen.getByText("footer")).toBeInTheDocument();
  });

  it("renders a bare card with only content", () => {
    const { container } = render(<Card>bare</Card>);
    expect(container.querySelector("div")).toHaveClass("bg-surface");
  });
});

describe("Checkbox / Separator / form controls", () => {
  it("renders a checkbox input", () => {
    render(<Checkbox aria-label="notify" />);
    expect(screen.getByRole("checkbox")).toBeInTheDocument();
  });

  it("renders separators in both orientations", () => {
    const { container } = render(<Separator />);
    expect(container.querySelector('[data-slot="separator"]')).toHaveClass("data-horizontal:h-px");
    const { container: vertical } = render(<Separator orientation="vertical" />);
    expect(vertical.querySelector('[data-slot="separator"]')).toHaveClass("data-vertical:w-px");
  });

  it("FieldError renders text or nothing", () => {
    const { rerender, container } = render(<FieldError error="Required" />);
    expect(screen.getByText("Required")).toBeInTheDocument();
    rerender(<FieldError />);
    expect(container.firstElementChild).toBeNull();
  });

  it("Label/Input/Textarea render with attributes", () => {
    render(
      <>
        <Label htmlFor="n">Name</Label>
        <Input id="n" placeholder="Enter name" />
        <Textarea id="d" placeholder="Details" />
      </>,
    );
    const input = screen.getByPlaceholderText("Enter name");
    expect(screen.getByRole("textbox", { name: "Name" })).toBe(input);
    expect(screen.getByPlaceholderText("Details")).toHaveAttribute("data-slot", "textarea");
  });

  it("PasswordInput toggles between password and text", () => {
    render(<PasswordInput aria-label="pw" />);
    const input = screen.getByLabelText("pw") as HTMLInputElement;
    expect(input.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect((screen.getByLabelText("pw") as HTMLInputElement).type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect((screen.getByLabelText("pw") as HTMLInputElement).type).toBe("password");
  });

  it("PasswordInput hides the toggle when requested", () => {
    render(<PasswordInput aria-label="pw" showToggle={false} />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("Badge", () => {
  it("renders label-less children", () => {
    render(<Badge>New</Badge>);
    expect(screen.getByText("New")).toBeInTheDocument();
  });

  it("applies variant classes", () => {
    render(<Badge variant="success">Paid</Badge>);
    expect(screen.getByText("Paid")).toHaveClass("bg-[var(--success-soft)]");
  });

  it("renders a status dot for success/warning/danger and not otherwise", () => {
    const { rerender } = render(<Badge variant="success">S</Badge>);
    expect(document.querySelector("[aria-hidden='true']")).not.toBeNull();

    rerender(<Badge variant="outline">S</Badge>);
    expect(document.querySelector("[aria-hidden='true']")).toBeNull();
  });
});