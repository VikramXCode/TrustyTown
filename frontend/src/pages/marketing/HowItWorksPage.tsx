import { CheckCircle2, ShieldCheck, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const pillars = [
  {
    title: "Book",
    icon: Wallet,
    description: "Compare transparent prices, view surge-free slots, and confirm your booking in under two minutes.",
  },
  {
    title: "Track",
    icon: CheckCircle2,
    description: "Get live notifications when your provider is on the way, starts work, and wraps up the service.",
  },
  {
    title: "Relax",
    icon: ShieldCheck,
  description: "Trusty Town Shield covers damages up to ₹25,000 with dedicated support until you are satisfied.",
  },
];

export const HowItWorksPage = () => {
  return (
    <div className="container mx-auto max-w-5xl px-4 py-16">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Three simple steps to a happier home</h1>
        <p className="mt-4 text-muted-foreground">
          From discovery to completion, Trusty Town orchestrates the entire experience with proactive updates and a dedicated support crew.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {pillars.map((pillar) => (
          <Card key={pillar.title} className="border border-border/70">
            <CardHeader className="space-y-2">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <pillar.icon className="h-6 w-6" />
              </div>
              <CardTitle>{pillar.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{pillar.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-16 space-y-6 rounded-3xl border border-primary/20 bg-primary/5 p-8">
  <h2 className="text-2xl font-semibold">Trusty Town Shield promise</h2>
        <p className="text-muted-foreground">
          Every booking is covered with damage protection, punctuality pledges, and a dedicated dispute resolution desk. If something feels off, we intervene within 24 hours.
        </p>
      </div>
    </div>
  );
};
