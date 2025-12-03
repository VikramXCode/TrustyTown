import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Zap, Wrench, Droplet, Wind, Sparkles, Hammer, Paintbrush, Home as HomeIcon, Settings, Bug, Car, Scissors, BookOpen, Shirt, Truck, Monitor, Shield, Camera, Droplets, PartyPopper } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import api from '@/lib/api';

const LOCAL_CATEGORY_ICONS: Record<string, any> = {
  'Electrician': Zap,
  'Plumber': Droplet,
  'AC Repair': Wind,
  'AC Repair / Technician': Wind,
  'Cleaner': Sparkles,
  'Cleaner / Home Cleaning': Sparkles,
  'Carpenter': Hammer,
  'Painter': Paintbrush,
  'Appliance Repair': Settings,
  'Pest Control': Bug,
  'Car / Bike Mechanic': Car,
  'Salon / Beauty Services': Scissors,
  'Home Tutor / Coaching': BookOpen,
  'Laundry / Dry Cleaning': Shirt,
  'Movers & Packers': Truck,
  'Computer / Laptop Repair': Monitor,
  'Security Services / Guards': Shield,
  'Tailoring / Stitching Services': Scissors,
  'Photography / Videography': Camera,
  'Plumbing & Sanitation': Droplets,
  'Event Planning / Decoration': PartyPopper,
  'Other Services': Wrench,
};

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'Electrician': 'Electrical repairs & installations',
  'Plumber': 'Plumbing & water solutions',
  'AC Repair': 'AC service & maintenance',
  'AC Repair / Technician': 'AC service & maintenance',
  'Cleaner': 'Professional cleaning services',
  'Cleaner / Home Cleaning': 'Professional cleaning services',
  'Carpenter': 'Furniture & woodwork',
  'Painter': 'Painting & decoration',
  'Appliance Repair': 'TV, fridge, washing machine repair',
  'Pest Control': 'Pest control & fumigation',
  'Car / Bike Mechanic': 'Vehicle repair & servicing',
  'Salon / Beauty Services': 'Beauty & grooming at home',
  'Home Tutor / Coaching': 'Personal tutoring services',
  'Laundry / Dry Cleaning': 'Laundry & dry cleaning pickup',
  'Movers & Packers': 'Relocation services',
  'Computer / Laptop Repair': 'Computer & laptop repairs',
  'Security Services / Guards': 'Security guard services',
  'Tailoring / Stitching Services': 'Custom tailoring & alterations',
  'Photography / Videography': 'Professional photo & video',
  'Plumbing & Sanitation': 'Plumbing & drainage solutions',
  'Event Planning / Decoration': 'Event planning & decoration',
  'Other Services': 'Various other services',
};
 

export const Home = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState<Array<{ name: string; count: number }>>([]);

  // Load categories from backend
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api.get('/api/services/categories');
        const payload = res.data?.data || [];
        if (!cancelled) setCategories(payload);
        if ((!payload || payload.length === 0) && !cancelled) {
          // Fallback: derive categories from providers list if categories API is empty
          try {
            const provRes = await api.get('/api/users/providers');
            const providers = provRes.data?.data || provRes.data || [];
            const counts: Record<string, number> = {};
            for (const p of providers) {
              const key = p.category || 'Other Services';
              counts[key] = (counts[key] || 0) + 1;
            }
            const derived = Object.entries(counts)
              .map(([name, count]) => ({ name, count }))
              .sort((a, b) => a.name.localeCompare(b.name));
            if (!cancelled) setCategories(derived);
          } catch {
            // ignore fallback failure
          }
        }
      } catch {
        // Primary API failed - attempt fallback from providers
        try {
          const provRes = await api.get('/api/users/providers');
          const providers = provRes.data?.data || provRes.data || [];
          const counts: Record<string, number> = {};
          for (const p of providers) {
            const key = p.category || 'Other Services';
            counts[key] = (counts[key] || 0) + 1;
          }
          const derived = Object.entries(counts)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => a.name.localeCompare(b.name));
          if (!cancelled) setCategories(derived);
        } catch {
          if (!cancelled) setCategories([]);
        }
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSearch = () => {
    if (searchQuery.trim()) {
      // Navigate to all services with search query
      navigate(`/category/all?search=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary via-primary to-secondary text-primary-foreground">
        <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxwYXRoIGQ9Ik0zNiAxOGMzLjMxNCAwIDYgMi42ODYgNiA2cy0yLjY4NiA2LTYgNi02LTIuNjg2LTYtNiAyLjY4Ni02IDYtNnoiIHN0cm9rZT0iI2ZmZiIgc3Ryb2tlLW9wYWNpdHk9Ii4xIi8+PC9nPjwvc3ZnPg==')] opacity-10" />
        <div className="container relative mx-auto px-4 py-20">
          <div className="max-w-3xl">
            <h1 className="text-5xl font-bold mb-4">Find Local Service Experts</h1>
            <p className="text-xl opacity-90 mb-8">
              Connect with verified professionals for all your home service needs
            </p>

            {/* Search Bar */}
            <div className="flex gap-2 mb-6 bg-card rounded-lg p-2 shadow-xl">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  className="pl-10 border-0 bg-transparent focus-visible:ring-0"
                  placeholder="Search by name, category, or service..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <Button size="lg" onClick={handleSearch}>Search</Button>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="container mx-auto px-4 py-12">
        <h2 className="text-3xl font-bold mb-2">Browse by Category</h2>
        <p className="text-muted-foreground mb-8">Choose a service category to find the best professionals near you</p>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 mb-12">
          {categories.map((category) => {
            const Icon = LOCAL_CATEGORY_ICONS[category.name] || Wrench;
            const providerCount = category.count || 0;
            
            return (
              <Card
                key={category.name}
                className="cursor-pointer transition-all hover:shadow-lg hover:scale-105"
                onClick={() => navigate(`/category/${encodeURIComponent(category.name)}`)}
              >
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <Icon className="h-6 w-6 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{category.name}</CardTitle>
                      <CardDescription className="text-xs">{providerCount} providers</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{CATEGORY_DESCRIPTIONS[category.name] || 'Find trusted professionals near you'}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
};
