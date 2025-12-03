import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Star } from "lucide-react";

const placeholderResults = [
  {
    name: "SparkRight Electric Co.",
    rating: 4.9,
    jobs: 812,
    badges: ["Verified", "Top rated"],
  },
  {
    name: "Urban Fix Pros",
    rating: 4.7,
    jobs: 640,
    badges: ["Verified"],
  },
  {
    name: "SecureSpark Electricals",
    rating: 4.8,
    jobs: 480,
  badges: ["Verified", "Trusty Town Shield"],
  },
];

export const SearchResultsPage = () => {
  return (
    <div className="container mx-auto px-4 py-16">
      <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Electricians near Chennai</h1>
          <p className="mt-3 text-muted-foreground">
            Real-time availability, transparent pricing, and community-reviewed professionals.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/services">Change filters</Link>
        </Button>
      </div>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {placeholderResults.map((result) => (
          <Card key={result.name} className="border border-border/70">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>{result.name}</span>
                <div className="flex items-center gap-1 text-sm font-medium text-primary">
                  <Star className="h-4 w-4" fill="currentColor" />
                  {result.rating.toFixed(1)}
                </div>
              </CardTitle>
              <CardDescription>{result.jobs} jobs completed</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {result.badges.map((badge) => (
                  <Badge key={badge} variant="secondary">{badge}</Badge>
                ))}
              </div>
              <Button asChild>
                <Link to="/login">Book now</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="mt-10 text-center text-xs text-muted-foreground">
        These are sample listings to illustrate the search layout. Live search connects to provider availability APIs.
      </p>
    </div>
  );
};
