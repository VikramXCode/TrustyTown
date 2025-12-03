import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Zap, ShieldCheck, Clock3 } from "lucide-react";

const electricianPackages = [
  {
    title: "Quick Fix Visit",
    price: "₹249",
    description: "Covers diagnosis for minor issues plus up to 30 minutes of labour. Spares billed separately.",
  },
  {
    title: "Smart Home Installation",
    price: "₹799",
    description: "Support for smart switches, doorbells, security cameras, and inverter setup.",
  },
  {
    title: "Full Home Wiring",
    price: "Custom quote",
    description: "Certified electricians for rewiring, builder handovers, and compliance certifications.",
  },
];

export const ElectricianServicePage = () => {
  return (
    <div className="container mx-auto max-w-5xl px-4 py-16">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-4">
          <Badge variant="secondary">Certified Experts</Badge>
          <h1 className="text-3xl font-semibold tracking-tight">Electricians you can count on</h1>
          <p className="text-muted-foreground">
            Emergency breakdowns, preventive maintenance, or smart upgrades—book verified professionals who bring branded spares, digital invoices, and 30-day workmanship warranty.
          </p>
          <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1">
              <Zap className="h-4 w-4 text-primary" />
              Rapid response in 40+ cities
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Background verified professionals
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/5 px-3 py-1">
              <Clock3 className="h-4 w-4 text-primary" />
              Slots from 7 AM to 10 PM
            </span>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" asChild>
              <Link to="/login">Book an electrician</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link to="/search">View nearby providers</Link>
            </Button>
          </div>
        </div>
        <Card className="border border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle>Included safety checks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>• ISI-certified tools and insulated ladders for high-reach jobs</p>
            <p>• Earthing and load balancing checks for every major repair</p>
            <p>• Optional energy audit for offices and co-working spaces</p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {electricianPackages.map((pkg) => (
          <Card key={pkg.title} className="border border-border/70">
            <CardHeader>
              <CardTitle>{pkg.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-lg font-semibold">{pkg.price}</p>
              <p className="text-sm text-muted-foreground">{pkg.description}</p>
              <Button variant="link" className="px-0" asChild>
                <Link to="/login">Schedule now</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
