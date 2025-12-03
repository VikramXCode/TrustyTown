import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const ContactPage = () => {
  return (
    <div className="container mx-auto max-w-4xl px-4 py-16">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">Let’s connect</h1>
        <p className="mt-3 text-muted-foreground">
          Whether you are a customer or a service provider, our support specialists are ready to help 7 days a week.
        </p>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <Card className="border border-border/70">
          <CardHeader>
            <CardTitle>Send us a message</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium" htmlFor="name">Full name</label>
              <Input id="name" placeholder="Your name" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="text-sm font-medium" htmlFor="email">Email</label>
                <Input id="email" type="email" placeholder="you@example.com" />
              </div>
              <div>
                <label className="text-sm font-medium" htmlFor="phone">Phone</label>
                <Input id="phone" type="tel" placeholder="9876543210" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium" htmlFor="message">How can we help?</label>
              <Textarea id="message" rows={5} placeholder="Share details about your requirement or issue." />
            </div>
            <Button className="w-full md:w-auto" disabled>
              Submit request
            </Button>
            <p className="text-xs text-muted-foreground">Form submissions will soon be linked to our support desk. For urgent issues call us at 1800-200-8811.</p>
          </CardContent>
        </Card>

        <Card className="border border-border/70 bg-muted/30">
          <CardHeader>
            <CardTitle>Support channels</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <div>
              <p className="font-medium text-foreground">Concierge desk</p>
              <p>1800-200-8811</p>
              <p className="text-xs">Available 7:00 AM – 10:00 PM IST</p>
            </div>
            <div>
              <p className="font-medium text-foreground">Provider onboarding</p>
              <p>partners@trustytown.site</p>
            </div>
            <div>
              <p className="font-medium text-foreground">Corporate tie-ups</p>
              <p>enterprise@trustytown.site</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
