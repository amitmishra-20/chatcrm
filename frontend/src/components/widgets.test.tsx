import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Kpi from "./Kpi";
import { ErrorBoundary } from "./ErrorBoundary";
import ShellSkeleton from "./features/shell/ShellSkeleton";
import { AppearanceControls } from "./features/shell/AppearanceControls";
import { AuthBrandPanel } from "./features/auth/AuthBrandPanel";
import { useUIStore, ACCENTS } from "@/stores/uiStore";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

const { LegalFooter } = await import("./features/shell/LegalFooter");

describe("Kpi", () => {
  it("renders title, value and optional extras", () => {
    render(
      <Kpi
        title="Revenue"
        value="₹12,000"
        featured
        subtitle="Last 30 days"
        icon={<span aria-hidden>icon</span>}
        delta={{ value: "+8%", up: true }}
        sparkline={<div data-testid="spark" />}
      />,
    );
    expect(screen.getByText("Revenue")).toBeInTheDocument();
    expect(screen.getByText("₹12,000")).toBeInTheDocument();
    expect(screen.getByText("+8%")).toHaveClass("text-[var(--success)]");
    expect(screen.getByText("Last 30 days")).toBeInTheDocument();
    expect(screen.getByTestId("spark")).toBeInTheDocument();
  });

  it("marks negative deltas in danger styling", () => {
    render(<Kpi title="Refunds" value="3" delta={{ value: "-2", up: false }} />);
    expect(screen.getByText("-2")).toHaveClass("text-[var(--danger)]");
  });

  it("renders a plain card when optional props are omitted", () => {
    render(<Kpi title="Orders" value="42" />);
    expect(screen.getByText("Orders")).toBeInTheDocument();
    expect(screen.getByText("42")).toBeInTheDocument();
  });
});

describe("ErrorBoundary", () => {
  const originalError = console.error;
  beforeEach(() => {
    console.error = vi.fn();
  });
  afterEach(() => {
    console.error = originalError;
  });

  it("renders children when nothing throws", () => {
    render(
      <ErrorBoundary>
        <p>all good</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText("all good")).toBeInTheDocument();
  });

  it("shows the default fallback after an error and reloads on demand", () => {
    const reload = vi.fn();
    Object.defineProperty(window, "location", { value: { reload }, configurable: true });
    function Boom(): never {
      throw new Error("kaboom");
    }
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("kaboom")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reload page" }));
    expect(reload).toHaveBeenCalled();
  });

  it("renders a custom fallback when provided", () => {
    function Boom(): never {
      throw new Error("nope");
    }
    render(
      <ErrorBoundary fallback={<p>custom fallback</p>}>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByText("custom fallback")).toBeInTheDocument();
  });
});

describe("ShellSkeleton", () => {
  it("renders the shell skeleton layout", () => {
    render(<ShellSkeleton />);
    expect(document.getElementById("main-content")).not.toBeNull();
    expect(document.querySelectorAll(".skeleton").length).toBeGreaterThan(10);
  });
});

describe("LegalFooter", () => {
  it("renders the year and legal links", () => {
    render(<LegalFooter />);
    expect(screen.getByText(`© ${new Date().getFullYear()} ChatCRM`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
    expect(screen.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "/terms");
  });
});

describe("AppearanceControls", () => {
  it("switches the theme mode from the ui store", () => {
    render(<AppearanceControls />);
    fireEvent.click(screen.getByRole("button", { name: "Dark theme" }));
    expect(useUIStore.getState().themeMode).toBe("dark");
    fireEvent.click(screen.getByRole("button", { name: "Light theme" }));
    expect(useUIStore.getState().themeMode).toBe("light");
  });

  it("renders an accent dot per ACCENTS and switches the accent", () => {
    render(<AppearanceControls />);
    expect(ACCENTS.length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: `${ACCENTS[0].label} accent` }));
    expect(useUIStore.getState().accent).toBe(ACCENTS[0].id);
    fireEvent.click(screen.getByRole("button", { name: `${ACCENTS[1].label} accent` }));
    expect(useUIStore.getState().accent).toBe(ACCENTS[1].id);
  });

  it("renders the page variant with section headings", () => {
    render(<AppearanceControls variant="page" />);
    expect(screen.getByText("Choose light or dark for the whole app")).toBeInTheDocument();
    expect(screen.getByText("Used for buttons, links and highlights")).toBeInTheDocument();
  });
});

describe("AuthBrandPanel", () => {
  it("renders the marketing copy and stats", () => {
    render(<AuthBrandPanel />);
    expect(screen.getByText("ChatCRM")).toBeInTheDocument();
    expect(screen.getByText("2,400+ shops run sales on ChatCRM")).toBeInTheDocument();
    expect(screen.getByText(/Commerce, from your/)).toBeInTheDocument();
  });
});