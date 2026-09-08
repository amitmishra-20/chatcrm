import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { useAuthContext } from "./AuthContext";
import { useChatContext } from "./ChatContext";
import { useDataContext } from "./DataContext";
import { useProductsContext } from "./ProductsContext";
import { useQuotationsContext } from "./QuotationsContext";
import { useOrdersInvoicesContext } from "./OrdersInvoicesContext";
import { useProfileContext } from "./ProfileContext";
import { useSearchContext } from "./SearchContext";
import { useUIContext } from "./UIContext";
import { useNotificationContext } from "./NotificationContext";
import { useSalesContext } from "./SalesContext";
import { useAppContext } from "./AppContext";

function Probe({ hook }: { hook: () => unknown }) {
  hook();
  return null;
}

describe.each([
  [useAuthContext, /within AuthProvider/],
  [useChatContext, /within ChatProvider/],
  [useDataContext, /within DataProvider/],
  [useProductsContext, /within ProductsProvider/],
  [useQuotationsContext, /within QuotationsProvider/],
  [useOrdersInvoicesContext, /within OrdersInvoicesProvider/],
  [useProfileContext, /within ProfileProvider/],
  [useSearchContext, /within SearchProvider/],
  [useUIContext, /within UIProvider/],
  [useNotificationContext, /within NotificationProvider/],
  [useSalesContext, /within SalesProvider/],
  [useAppContext, /within an AppProvider/],
] as const)("%s", (hook, pattern) => {
  it("throws when rendered outside its provider", () => {
    expect(() => render(<Probe hook={hook} />)).toThrow(pattern);
  });
});