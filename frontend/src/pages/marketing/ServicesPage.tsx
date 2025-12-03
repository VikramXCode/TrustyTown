import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const serviceCategories = [
  {
    title: "Electrical",
    description: "Wiring, appliance installation, power backup solutions, and emergency repairs.",
    slug: "electrician",
    featured: true,
  },
  {
    title: "Plumbing",
    description: "Pipe fittings, bathroom renovations, leak repair, and water purifier service.",
    slug: "plumber",
  },
  {
    title: "Home Cleaning",
    description: "Deep cleaning, sofa shampooing, kitchen detailing, and tenant move-outs.",
    slug: "cleaning",
  },
  {
    title: "Appliance Repair",
    description: "Quick turnaround for AC, refrigerator, washing machine, and RO servicing.",
    slug: "appliance-repair",
  },
  {
    title: "Painting & Interiors",
    description: "Colour consultations, texture walls, drywall maintenance, and full-home painting.",
    slug: "painting",
  },
  {
    title: "Pest Control",
    description: "Child-safe treatments for termites, cockroaches, mosquitoes, and rodents.",
    slug: "pest-control",
  },
  {
    title: "Home Security",
    description: "CCTV installation, smart doorbells, video intercoms, and alarm systems.",
    slug: "security",
  },
  {
    title: "Wellness at Home",
    description: "Salon, grooming, massage therapy, yoga instruction, and physiotherapy.",
    slug: "wellness",
  },
];

export const ServicesPage = () => {
  return (
    <div className="container mx-auto px-4 py-16">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-3xl font-semibold tracking-tight">All services under one roof</h1>
        <p className="mt-4 text-muted-foreground">
          Choose from 80+ vetted service categories designed for Indian homes, gated communities, and small businesses. Book instantly or schedule recurring visits.
        </p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {serviceCategories.map((category) => (
          <Card key={category.slug} className="group flex h-full flex-col border border-border/60 transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
            <CardHeader className="flex flex-row items-start justify-between space-y-0 p-6">
              <CardTitle className="text-xl font-semibold">{category.title}</CardTitle>
              {category.featured && <Badge variant="secondary">Popular</Badge>}
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between space-y-4 p-6 pt-0">
              <p className="text-sm text-muted-foreground">{category.description}</p>
              <Link
                to={`/services/${category.slug}`}
                className="inline-flex items-center text-sm font-medium text-primary hover:underline"
              >
                Explore providers
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-16 rounded-3xl border border-primary/30 bg-primary/5 p-10 text-center">
        <h2 className="text-2xl font-semibold">Need something custom?</h2>
        <p className="mt-2 text-muted-foreground">
          Tell us your requirement and our concierge desk will share curated provider options within 30 minutes.
        </p>
        <Link to="/contact" className="mt-4 inline-flex items-center text-sm font-medium text-primary hover:underline">
          Connect with concierge
          <ArrowRight className="ml-1 h-4 w-4" />
        </Link>
      </div>
    </div>
  );
};
