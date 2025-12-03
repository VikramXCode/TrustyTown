import { useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const categoryCopy: Record<string, { title: string; intro: string; highlights: string[] }> = {
  electrician: {
    title: "Electricians",
    intro: "Certified professionals for installations, emergency fixes, and smart home upgrades.",
    highlights: [
      "Emergency support within 90 minutes",
      "On-site safety checks and branded spares",
      "Expertise across residential, office, and retail projects",
    ],
  },
  plumber: {
    title: "Plumbers",
    intro: "Quick help for leakages, bathroom fittings, water purifier service, and tank cleaning.",
    highlights: [
      "Transparent pricing and parts warranty",
      "Waterproofing and renovation specialists",
      "AMC plans for apartments and gated communities",
    ],
  },
  cleaning: {
    title: "Home Cleaning",
    intro: "Deep cleaning squads, kitchen detailing, sofa shampooing, and move-out support.",
    highlights: [
      "Hospital-grade disinfectants and eco options",
      "Dedicated supervisor for every project",
      "Custom packages for 1BHK to villa-sized homes",
    ],
  },
};

export const ServiceCategoryPage = () => {
  const { categorySlug } = useParams();

  const content = useMemo(() => {
    if (!categorySlug) return null;
    return categoryCopy[categorySlug] ?? {
      title: categorySlug.replace(/-/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()),
      intro: "We are onboarding verified specialists for this category. Share your requirement and our concierge team will assist you shortly.",
      highlights: [
        "Handpicked experts available on demand",
        "Transparent pricing and digital invoices",
        "Background-verified partners across major cities",
      ],
    };
  }, [categorySlug]);

  if (!content) {
    return null;
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-16">
      <div className="space-y-4">
        <Badge variant="secondary" className="uppercase">Service spotlight</Badge>
        <h1 className="text-3xl font-semibold tracking-tight">{content.title}</h1>
        <p className="text-muted-foreground">{content.intro}</p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {content.highlights.map((item) => (
          <Card key={item} className="border border-border/70">
            <CardHeader>
              <CardTitle className="text-lg">What to expect</CardTitle>
              <CardDescription>{content.title} on Trusty Town</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{item}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mt-12 border border-primary/20 bg-primary/5">
        <CardContent className="flex flex-col items-start gap-4 p-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Ready to book a professional?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Share a few details and our concierge team will match you with the best-rated providers in your area.
            </p>
          </div>
          <Button asChild>
            <Link to="/login">Start booking</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};
