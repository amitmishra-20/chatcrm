import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function Kpi({ title, value }: { title: string; value: number | string }) {
  return (
    <Card className="border-[#ECEEFA]">
      <CardHeader className="pb-2">
        <p className="text-xs uppercase tracking-wide text-[#7C819B]">
          {title}
        </p>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-semibold text-[#191B2C]">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
