import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle, Star, Sparkles, Shield, Clock, Users, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const featuredServices = [
  {
    title: "Electricians",
    description: "Certified experts for wiring, repairs & smart home installs.",
    link: "/services/electrician",
  },
  {
    title: "Plumbers",
    description: "Trusted professionals for leaks, fittings, and bathroom upgrades.",
    link: "/services/plumber",
  },
  {
    title: "AC Technicians",
    description: "Fast service for installation, repair, and seasonal maintenance.",
    link: "/services/ac-repair",
  },
  {
    title: "Home Cleaning",
    description: "Deep cleaning teams for sparkling homes and offices.",
    link: "/services/cleaning",
  },
];

const benefits = [
  {
    icon: Shield,
    title: "Vetted & Verified",
  description: "Every professional completes background checks and skill assessments before joining Trusty Town.",
  },
  {
    icon: Clock,
    title: "On-Time Guarantee",
    description: "Choose slots that suit you and track your provider in real-time with proactive status updates.",
  },
  {
    icon: Users,
    title: "Community Rated",
    description: "Thousands of customers rate and review providers to help you book with confidence.",
  },
];

const steps = [
  {
    title: "Tell us what you need",
    description: "Search by service or describe your requirement to get the perfect match.",
  },
  {
    title: "Compare vetted providers",
    description: "Browse curated profiles, verified badges, and transparent pricing.",
  },
  {
    title: "Book & relax",
    description: "Schedule instantly, pay securely, and track updates until the job is done.",
  },
];

const testimonials = [
  {
    quote: "Booking a last-minute electrician took less than 5 minutes. Professional, punctual, and polite!",
    name: "Aishwarya K.",
    location: "Bengaluru",
  },
  {
  quote: "I love the transparent pricing and verified reviews. Trusty Town is my go-to for home projects now.",
    name: "Rahul S.",
    location: "Hyderabad",
  },
  {
    quote: "As a working parent, the recurring cleaning plans are a lifesaver. Truly seamless experience.",
    name: "Nikita M.",
    location: "Pune",
  },
];

export const LandingPage = () => {
  return (
    <div className="flex flex-col">
      <section className="relative overflow-hidden border-b bg-gradient-to-br from-secondary/10 via-background to-background">
        <div className="container relative z-10 mx-auto grid min-h-[70vh] place-items-center gap-10 px-4 py-24 lg:grid-cols-2">
          <div className="space-y-6">
            <Badge variant="secondary" className="flex w-fit items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Trusted by 25k+ homes every month
            </Badge>
            <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">
              Book verified home service professionals in minutes
            </h1>
            <p className="max-w-xl text-lg text-muted-foreground">
              From electricians and plumbers to deep cleaning and appliance repair—find trusted experts near you, compare ratings, and confirm your booking instantly.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link to="/services">Explore services</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/provider-signup">Become a provider</Link>
              </Button>
            </div>
            <div className="flex items-center gap-4 pt-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Star className="h-4 w-4 text-primary" fill="currentColor" />
                4.8/5 average rating
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CheckCircle className="h-4 w-4 text-primary" />
                Service across 40+ cities
              </div>
            </div>
          </div>
          <Card className="w-full max-w-lg border-primary/20 bg-background/80 shadow-xl backdrop-blur">
            <CardContent className="space-y-6 p-6">
              <div>
                <h2 className="text-xl font-semibold">Find the right pro</h2>
                <p className="text-sm text-muted-foreground">Search by service, location, or provider name.</p>
              </div>
              <div className="space-y-4">
                <Input placeholder="What service do you need? (e.g. AC repair, deep cleaning)" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input placeholder="City" />
                  <Input placeholder="Locality (optional)" />
                </div>
                <Button className="w-full" size="lg" asChild>
                  <Link to="/search">Search providers</Link>
                </Button>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-dashed border-primary/30 bg-primary/5 p-3 text-sm">
                <Phone className="h-4 w-4 text-primary" />
                Need help booking? Call our concierge desk at <span className="font-medium text-primary">1800-200-8811</span>
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="absolute inset-0 -z-10">
          <div className="absolute left-[10%] top-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute right-[20%] top-10 h-96 w-96 rounded-full bg-secondary/10 blur-3xl" />
          <div className="absolute bottom-10 right-10 h-64 w-64 rounded-full bg-primary/5 blur-3xl" />
        </div>
      </section>

      <section className="container mx-auto px-4 py-16">
        <div className="flex flex-col items-center justify-between gap-6 text-center md:flex-row md:text-left">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Popular services for busy homes</h2>
            <p className="mt-2 max-w-md text-muted-foreground">
              Discover top-rated professionals across essential categories, ready to help 24/7.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link to="/services">View all services</Link>
          </Button>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {featuredServices.map((service) => (
            <Card key={service.title} className="group border border-border/60 transition hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
              <CardContent className="space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-semibold">{service.title}</h3>
                  <ArrowRight className="h-5 w-5 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary" />
                </div>
                <p className="text-sm text-muted-foreground">{service.description}</p>
                <Button variant="link" className="px-0" asChild>
                  <Link to={service.link}>Book now</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y bg-muted/30">
        <div className="container mx-auto grid gap-10 px-4 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="space-y-6">
            <h2 className="text-3xl font-semibold tracking-tight">How Trusty Town works</h2>
            <p className="max-w-xl text-muted-foreground">
              We blend smart matching with a human concierge to ensure every booking is seamless from start to finish.
            </p>
            <div className="grid gap-5">
              {steps.map((step, index) => (
                <div key={step.title} className="flex gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 font-semibold text-primary">
                    0{index + 1}
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold">{step.title}</h3>
                    <p className="text-sm text-muted-foreground">{step.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <Card className="border border-primary/20 bg-background/80 shadow-xl">
            <CardContent className="space-y-6 p-6">
              <div className="space-y-2">
                <h3 className="text-xl font-semibold">Why customers trust us</h3>
                <p className="text-sm text-muted-foreground">Built-in safeguards mean you never have to worry about who is entering your home.</p>
              </div>
              <div className="space-y-4">
                {benefits.map((benefit) => (
                  <div key={benefit.title} className="flex gap-3 rounded-lg border border-border/80 bg-muted/40 p-4">
                    <div className="mt-1 rounded-md bg-primary/10 p-2">
                      <benefit.icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <h4 className="text-base font-semibold">{benefit.title}</h4>
                      <p className="text-sm text-muted-foreground">{benefit.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="container mx-auto px-4 py-16">
        <div className="flex flex-col gap-8 lg:flex-row">
          <div className="lg:w-1/3">
            <h2 className="text-3xl font-semibold tracking-tight">Stories from our community</h2>
            <p className="mt-3 text-muted-foreground">
              Real customers share how Trusty Town helps them save time and stress on home maintenance.
            </p>
            <Button className="mt-6" asChild>
              <Link to="/signup">Join the community</Link>
            </Button>
          </div>
          <div className="lg:w-2/3">
            <div className="grid gap-6 md:grid-cols-2">
              {testimonials.map((item) => (
                <Card key={item.name} className="h-full border border-border/60 bg-background/80">
                  <CardContent className="flex h-full flex-col gap-4 p-6">
                    <p className="text-sm text-muted-foreground">“{item.quote}”</p>
                    <div className="mt-auto">
                      <p className="text-sm font-semibold">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.location}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-y bg-primary text-primary-foreground">
        <div className="container mx-auto flex flex-col items-center gap-6 px-4 py-16 text-center md:flex-row md:justify-between md:text-left">
          <div className="space-y-3">
            <h2 className="text-3xl font-semibold">Ready to experience hassle-free services?</h2>
            <p className="max-w-xl text-primary-foreground/90">
              Create a free account in under a minute and book verified experts tailored to your needs.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" variant="secondary" asChild>
              <Link to="/signup">Sign up as a customer</Link>
            </Button>
            <Button size="lg" variant="outline" className="border-primary-foreground text-primary-foreground" asChild>
              <Link to="/provider-signup">Partner with Trusty Town</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
};
