import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function Kpi({ title, value }: { title: string; value: number | string }) {
  return (
    <Card className="border-border">
      <CardHeader className="pb-2">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-extrabold tabular-nums tracking-tight text-foreground">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
