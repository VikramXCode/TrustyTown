import { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, ArrowLeft, Star, MapPin, CheckCircle, Phone, MessageCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import api from '@/lib/api';

export const CategoryProviders = () => {
  const { category } = useParams<{ category: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const searchParam = searchParams.get('search');
    if (searchParam) {
      setSearchQuery(searchParam);
    }
  }, [searchParams]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const params: any = {};
        if (category && category !== 'all') params.category = decodeURIComponent(category);
        if (searchQuery) params.search = searchQuery;
        params.sort = 'rating';
        const { data } = await api.get('/api/users/providers', { params });
        setProviders(data?.data || data || []);
      } catch (e) {
        setProviders([]);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [category, searchQuery]);

  const filteredProviders = useMemo(() => {
    // Backend already filters/sorts; still do a light client filter for safety
    const decodedCategory = category && category !== 'all' ? decodeURIComponent(category) : null;
    return providers.filter((p) => !decodedCategory || p.category === decodedCategory);
  }, [providers, category]);

  const handleSearch = () => {
    // Update URL with search query
    if (searchQuery.trim()) {
      navigate(`/category/${category}?search=${encodeURIComponent(searchQuery)}`);
    } else {
      navigate(`/category/${category}`);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header Section */}
      <section className="bg-gradient-to-br from-primary via-primary to-secondary text-primary-foreground">
        <div className="container mx-auto px-4 py-12">
          <Button
            variant="ghost"
            className="mb-4 text-primary-foreground hover:bg-primary-foreground/10"
            onClick={() => navigate('/')}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Categories
          </Button>
          
          <h1 className="text-4xl font-bold mb-2">
            {category ? decodeURIComponent(category) : 'All Services'}
          </h1>
          <p className="text-lg opacity-90 mb-6">
            {filteredProviders.length} {filteredProviders.length === 1 ? 'provider' : 'providers'} available
          </p>

          {/* Search Bar */}
          <div className="max-w-2xl">
            <div className="flex gap-2 bg-card rounded-lg p-2 shadow-xl">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  className="pl-10 border-0 bg-transparent focus-visible:ring-0"
                  placeholder="Search providers..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
              </div>
              <Button onClick={handleSearch}>Search</Button>
            </div>
          </div>
        </div>
      </section>

      {/* Providers Section */}
      <section className="container mx-auto px-4 py-12">
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Loading...</div>
        ) : filteredProviders.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProviders.map((provider: any) => (
              <Card key={provider._id} className="hover:shadow-lg transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold text-lg">{provider.shopName}</h3>
                      {provider.name && (
                        <p className="text-sm text-muted-foreground">{provider.name}</p>
                      )}
                      <div className="mt-1">
                        <Badge variant="outline">{provider.category}</Badge>
                      </div>
                    </div>
                    {provider.verified && <CheckCircle className="h-5 w-5 text-primary" />}
                  </div>
                  <div className="mt-3 space-y-1 text-sm">
                    <div className="flex items-center gap-2">
                      <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      <span className="font-medium">{provider.rating?.toFixed?.(1) || 'New'}</span>
                      <span className="text-muted-foreground">({provider.completedJobs || 0} jobs)</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <MapPin className="h-4 w-4" />
                      <span className="truncate">{provider.address}</span>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => navigate(`/user/provider/${provider._id}`)}
                  >
                    View Profile
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1"
                    onClick={() =>
                      navigate(`/user/bookings/new?providerId=${provider._id}`, {
                        state: { provider },
                      })
                    }
                  >
                    Book
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <p className="text-muted-foreground text-lg">
              No providers found {searchQuery && `for "${searchQuery}"`}. Try a different search term.
            </p>
          </div>
        )}
      </section>
    </div>
  );
};
