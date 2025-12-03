import { Outlet, NavLink, Link } from "react-router-dom";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";

const navItems = [
  { label: "Services", to: "/services" },
  { label: "How it Works", to: "/how-it-works" },
  { label: "About", to: "/about" },
  { label: "Contact", to: "/contact" },
];

const MobileNav = () => (
  <Sheet>
    <SheetTrigger asChild>
      <Button variant="ghost" size="icon" className="lg:hidden">
        <Menu className="h-5 w-5" />
      </Button>
    </SheetTrigger>
    <SheetContent side="right" className="w-64 p-0">
      <nav className="flex flex-col gap-2 p-6">
        {navItems.map((item) => (
          <SheetClose asChild key={item.to}>
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                `text-base font-medium transition-colors ${isActive ? "text-primary" : "text-muted-foreground hover:text-primary"}`
              }
            >
              {item.label}
            </NavLink>
          </SheetClose>
        ))}
        <SheetClose asChild>
          <Link to="/search" className="text-base font-medium text-muted-foreground hover:text-primary">
            Search Providers
          </Link>
        </SheetClose>
        <div className="mt-6 flex flex-col gap-2">
          <SheetClose asChild>
            <Button asChild>
              <Link to="/login">Log in</Link>
            </Button>
          </SheetClose>
          <SheetClose asChild>
            <Button variant="outline" asChild>
              <Link to="/provider-signup">Become a Provider</Link>
            </Button>
          </SheetClose>
        </div>
      </nav>
    </SheetContent>
  </Sheet>
);

const LandingLayout = () => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between px-4">
          <Link to="/" className="flex items-center">
            <span className="text-xl font-semibold tracking-tight">Trusty Town</span>
          </Link>
          <nav className="hidden items-center gap-8 lg:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-sm font-medium transition-colors ${isActive ? "text-primary" : "text-muted-foreground hover:text-primary"}`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Link to="/search" className="text-sm font-medium text-muted-foreground transition-colors hover:text-primary">
              Search Providers
            </Link>
          </nav>
          <div className="hidden items-center gap-3 lg:flex">
            <Button variant="ghost" asChild>
              <Link to="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link to="/signup">Sign up</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/provider-signup">Become a Provider</Link>
            </Button>
          </div>
          <MobileNav />
        </div>
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="border-t border-border/40 bg-muted/30">
        <div className="container grid gap-8 px-4 py-10 md:grid-cols-4">
          <div className="space-y-3">
            <Link to="/" className="flex items-center text-lg font-semibold">
              Trusty Town
            </Link>
            <p className="text-sm text-muted-foreground">Connecting you with trusted home service professionals across India.</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wide">Company</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link to="/about" className="hover:text-primary">About us</Link></li>
              <li><Link to="/contact" className="hover:text-primary">Contact</Link></li>
              <li><Link to="/how-it-works" className="hover:text-primary">How it works</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wide">Services</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link to="/services/electrician" className="hover:text-primary">Electricians</Link></li>
              <li><Link to="/services" className="hover:text-primary">Popular services</Link></li>
              <li><Link to="/search" className="hover:text-primary">Search results</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wide">Get the app</h3>
            <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
              <Button variant="outline" className="justify-start" disabled>
                Coming soon to iOS
              </Button>
              <Button variant="outline" className="justify-start" disabled>
                Coming soon to Android
              </Button>
            </div>
          </div>
        </div>
        <div className="border-t border-border/40 bg-muted/40">
          <div className="container flex flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground md:flex-row">
            <span>© {new Date().getFullYear()} Trusty Town. All rights reserved.</span>
            <div className="flex items-center gap-3">
              <Link to="/privacy" className="hover:text-primary">Privacy</Link>
              <Link to="/terms" className="hover:text-primary">Terms</Link>
              <Link to="/contact" className="hover:text-primary">Support</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingLayout;
