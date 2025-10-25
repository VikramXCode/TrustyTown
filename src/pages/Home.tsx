import { useState, useMemo } from 'react';
import { Search, Filter, TrendingUp, Zap, Star } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProviderCard } from '@/components/ProviderCard';
import { mockUsers, ServiceCategory } from '@/data/mockData';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const categories: ServiceCategory[] = [
  'Electrician',
  'Plumber',
  'AC Repair',
  'Cleaner',
  'Carpenter',
  'Painter',
  'Home Cleaning',
  'Appliance Repair',
  'Other Services',
];

type SortFilter = 'rating' | 'nearest' | 'fast';

export const Home = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortFilter>('rating');

  const providers = mockUsers.filter((u) => u.role === 'provider');

  const filteredProviders = useMemo(() => {
    let filtered = providers;

    // Filter by search
    if (searchQuery) {
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.shopName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.category?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Filter by category
    if (selectedCategory !== 'all') {
      filtered = filtered.filter((p) => p.category === selectedCategory);
    }

    // Sort
    filtered = [...filtered].sort((a, b) => {
      if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0);
      if (sortBy === 'fast') {
        const aTime = parseInt(a.responseTime || '99');
        const bTime = parseInt(b.responseTime || '99');
        return aTime - bTime;
      }
      return 0; // nearest would use location data
    });

    return filtered;
  }, [providers, searchQuery, selectedCategory, sortBy]);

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
                />
              </div>
              <Button size="lg">Search</Button>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="container mx-auto px-4 py-12">
        <h2 className="text-2xl font-bold mb-6">Popular Categories</h2>
        <div className="flex gap-3 flex-wrap mb-8">
          <Badge
            className={`cursor-pointer px-4 py-2 text-sm ${
              selectedCategory === 'all' ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80'
            }`}
            onClick={() => setSelectedCategory('all')}
          >
            All Services
          </Badge>
          {categories.map((cat) => (
            <Badge
              key={cat}
              className={`cursor-pointer px-4 py-2 text-sm ${
                selectedCategory === cat ? 'bg-primary text-primary-foreground' : 'bg-muted hover:bg-muted/80'
              }`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </Badge>
          ))}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-4 mb-8">
          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm font-medium">Sort by:</span>
          </div>
          <Button
            variant={sortBy === 'rating' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSortBy('rating')}
          >
            <Star className="h-4 w-4 mr-2" />
            Best Rated
          </Button>
          <Button
            variant={sortBy === 'nearest' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSortBy('nearest')}
          >
            <TrendingUp className="h-4 w-4 mr-2" />
            Nearest
          </Button>
          <Button
            variant={sortBy === 'fast' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSortBy('fast')}
          >
            <Zap className="h-4 w-4 mr-2" />
            Fast Responder
          </Button>
        </div>

        {/* Provider Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProviders.map((provider) => (
            <ProviderCard key={provider.id} provider={provider} />
          ))}
        </div>

        {filteredProviders.length === 0 && (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">No providers found. Try adjusting your filters.</p>
          </div>
        )}
      </section>
    </div>
  );
};
