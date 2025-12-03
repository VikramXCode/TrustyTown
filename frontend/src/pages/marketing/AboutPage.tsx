import { Card, CardContent } from "@/components/ui/card";

const stats = [
  { label: "Cities served", value: "40+" },
  { label: "Monthly bookings", value: "25k" },
  { label: "Verified partners", value: "8,700" },
  { label: "Support rating", value: "4.9/5" },
];

export const AboutPage = () => {
  return (
    <div className="container mx-auto px-4 py-16">
      <div className="mx-auto max-w-3xl space-y-6 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Built for trust in the home services market</h1>
        <p className="text-muted-foreground">
          Trusty Town began in Chennai with a simple belief: people deserve reliable help without spending hours calling references. Today we blend technology with human concierge teams to deliver delightful experiences across Indian metros.
        </p>
      </div>

      <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((item) => (
          <Card key={item.label} className="border border-border/70">
            <CardContent className="space-y-2 p-6 text-center">
              <p className="text-3xl font-semibold text-primary">{item.value}</p>
              <p className="text-sm text-muted-foreground uppercase tracking-wider">{item.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-16 grid gap-10 lg:grid-cols-2">
        <Card className="border border-border/70">
          <CardContent className="space-y-4 p-6">
            <h2 className="text-2xl font-semibold">Our mission</h2>
            <p className="text-muted-foreground">
              We empower independent service professionals with digital tools, fair pricing, and steady demand while ensuring customers enjoy predictable, high-quality service every time.
            </p>
          </CardContent>
        </Card>
        <Card className="border border-border/70">
          <CardContent className="space-y-4 p-6">
            <h2 className="text-2xl font-semibold">Values we live by</h2>
            <ul className="space-y-3 text-sm text-muted-foreground">
              <li>• Reliability first — punctuality, communication, and accountability in every interaction.</li>
              <li>• Local empowerment — upskilling and rewarding community experts with transparent earnings.</li>
              <li>• Safety & inclusion — background verification, ID checks, and responsive support for every booking.</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
