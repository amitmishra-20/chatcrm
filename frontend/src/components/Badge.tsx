import { Badge as UiBadge } from "@/components/ui/badge";

export default function Badge({
  text,
  tone = "teal",
}: {
  text: string;
  tone?: "teal" | "orange" | "gray" | "red";
}) {
  const variant =
    tone === "orange"
      ? "warning"
      : tone === "gray"
        ? "secondary"
        : tone === "red"
          ? "danger"
          : "default";
  return <UiBadge variant={variant as any}>{text}</UiBadge>;
}
