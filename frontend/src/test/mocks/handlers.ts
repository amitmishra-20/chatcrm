import { http, HttpResponse } from "msw";

const me = {
  id: 1,
  user_id: "me",
  first_name: "Me",
  last_name: "Self",
  mobile_number: "",
  email: "me@x.com",
  role: "business",
};

export const handlers = [
  http.get("*/auth/me", () => HttpResponse.json(me)),
  http.get("*/profile/me", () => HttpResponse.json({ default_address: "" })),
  http.get("*/quotations/", () => HttpResponse.json([])),
  http.get("*/orders/", () => HttpResponse.json([])),
  http.get("*/invoices/", () => HttpResponse.json([])),
  http.get("*/notifications/", () => HttpResponse.json([])),
  http.get("*/notifications", () => HttpResponse.json([])),
  http.get("*/chat/conversations", () => HttpResponse.json([])),
  http.get("*/products*", () => HttpResponse.json([])),
  http.get("*/dashboard/business", () => HttpResponse.json({ revenue: 0 })),
  http.get("*/dashboard/customer", () => HttpResponse.json({ spent: 0 })),
  http.get("*/dashboard/due-reminders", () => HttpResponse.json([])),
  http.get("*/admin/overview", () => HttpResponse.json({ users: 0 })),
  http.get("*/orders/status-options", () => HttpResponse.json({ statuses: ["pending", "shipped"] })),
  http.post("*/auth/logout", () => HttpResponse.json({ ok: true })),
];
