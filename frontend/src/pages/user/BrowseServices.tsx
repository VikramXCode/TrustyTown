import { useState, useEffect } from 'react';
import { Search, Star, MapPin, Phone, MessageCircle, CheckCircle, SlidersHorizontal, Zap, Droplet, Wind, Sparkles, Hammer, Paintbrush, Settings, Bug, Car, Scissors, BookOpen, Shirt, Truck, Monitor, Shield, Camera, Droplets, PartyPopper, Wrench } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import api from '@/lib/api';
import { useNavigate } from 'react-router-dom';
// Categories are loaded from backend to avoid hardcoded lists

// Map icon names to components
const iconMap: Record<string, any> = {
  Zap, Droplet, Wind, Sparkles, Hammer, Paintbrush, Settings, Bug, Car, 
  Scissors, BookOpen, Shirt, Truck, Monitor, Shield, Camera, Droplets, 
  PartyPopper, Wrench
};

interface Provider {
  _id: string;
  name: string;
  email: string;
  phone: string;
  category: string;
  shopName?: string;
  address: string;
  specialization?: string;
  rating: number;
  completedJobs: number;
  estimatedPrice?: string;
  verified: boolean;
  responseTime?: string;
  distance?: number;
}

const BrowseServices = () => {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [filteredProviders, setFilteredProviders] = useState<Provider[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('rating');
  const [loading, setLoading] = useState(true);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);
  const [categories, setCategories] = useState<Array<{ name: string; count?: number; icon?: string }>>([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchProviders();
    fetchCategories();
  }, []);

  useEffect(() => {
    filterAndSortProviders();
  }, [searchQuery, selectedCategory, sortBy, providers]);

  const fetchProviders = async () => {
    try {
      const response = await api.get('/api/users/providers');
      const payload = response.data?.data || response.data;
      setProviders(payload);
    } catch (error) {
      console.error('Error fetching providers:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await api.get('/api/services/categories');
      const payload = res.data?.data || [];
      setCategories(payload);
    } catch {
      setCategories([]);
    }
  };

  const filterAndSortProviders = () => {
    let filtered = [...providers];

    // Search filter
    if (searchQuery) {
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.specialization?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Category filter
    if (selectedCategory !== 'all') {
      filtered = filtered.filter((p) => p.category === selectedCategory);
    }

    // Sort
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'rating':
          return (b.rating || 0) - (a.rating || 0);
        case 'nearest':
          return (a.distance || 999) - (b.distance || 999);
        case 'response': {
          const toMinutes = (v?: string | number) => {
            if (typeof v === 'number') return v;
            if (typeof v === 'string') {
              const num = parseInt(v.replace(/[^0-9]/g, ''), 10);
              return isNaN(num) ? 60 : num;
            }
            return 60;
          };
          return toMinutes(a.responseTime as any) - toMinutes(b.responseTime as any);
        }
        case 'verified':
          return b.verified === a.verified ? 0 : b.verified ? 1 : -1;
        default:
          return 0;
      }
    });

    setFilteredProviders(filtered);
  };

  const handleCall = (phone: string) => {
    window.location.href = `tel:${phone}`;
  };

  const handleWhatsApp = (phone: string, name: string) => {
  const message = encodeURIComponent(`Hi ${name}, I found you on Trusty Town and would like to book your service.`);
    window.open(`https://wa.me/${phone.replace(/\D/g, '')}?text=${message}`, '_blank');
  };

  const handleBookNow = (provider: Provider) => {
    setSelectedProvider(provider);
    setBookingDialogOpen(true);
  };

  const proceedToBooking = () => {
    if (selectedProvider) {
      navigate(`/user/bookings/new?providerId=${selectedProvider._id}`, {
        state: { provider: selectedProvider },
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Browse Services</h1>
        <p className="text-gray-600 mt-2">Find trusted service providers in your area</p>
      </div>

      {/* Search and Filters */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
            <Input
              placeholder="Search by name, category, or specialization..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button variant="outline" className="sm:w-auto">
            <SlidersHorizontal className="h-4 w-4 mr-2" />
            Filters
          </Button>
        </div>

        <div className="flex flex-wrap gap-3">
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((cat) => (
                <SelectItem key={cat.name} value={cat.name}>
                  {cat.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rating">Best Rated</SelectItem>
              <SelectItem value="nearest">Nearest</SelectItem>
              <SelectItem value="response">Fast Responder</SelectItem>
              <SelectItem value="verified">Verified First</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Featured Categories */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {categories.slice(0, 6).map((cat) => {
          const Icon = iconMap[cat.icon || cat.name] || Wrench;
          const isActive = selectedCategory === cat.name;
          return (
            <Button
              key={cat.name}
              variant={isActive ? 'default' : 'outline'}
              aria-pressed={isActive}
              className="h-20 flex-col gap-2"
              onClick={() => setSelectedCategory(cat.name)}
            >
              <Icon className="h-6 w-6" />
              <span className="text-xs">{cat.name}</span>
            </Button>
          );
        })}
      </div>

      {/* Provider Cards */}
      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Loading providers...</p>
        </div>
      ) : filteredProviders.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-600">No providers found. Try adjusting your filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProviders.map((provider) => (
            <Card key={provider._id} className="hover:shadow-lg transition-shadow">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <Avatar className="h-16 w-16">
                    <AvatarImage src="" alt={provider.name} />
                    <AvatarFallback className="text-lg">
                      {provider.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-semibold text-lg">{provider.shopName || provider.name}</h3>
                          {provider.name && provider.shopName && (
                            <p className="text-sm text-gray-600">{provider.name}</p>
                          )}
                        </div>
                      {provider.verified && (
                        <Badge variant="secondary" className="bg-green-50 text-green-700">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      )}
                    </div>

                    <div className="mt-2 space-y-1">
                      <div className="flex items-center gap-2">
                        <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                        <span className="font-medium">{provider.rating?.toFixed(1) || 'New'}</span>
                        <span className="text-sm text-gray-500">
                          ({provider.completedJobs || 0} jobs)
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <MapPin className="h-4 w-4" />
                        <span>{provider.address || 'Location not specified'}</span>
                      </div>
                    </div>

                    <div className="mt-3">
                      <Badge variant="outline">{provider.category}</Badge>
                      {provider.specialization && (
                        <p className="text-sm text-gray-600 mt-2">{provider.specialization}</p>
                      )}
                    </div>

                    {provider.estimatedPrice && (
                      <div className="mt-3">
                        <span className="text-lg font-bold text-blue-600">
                          ₹{provider.estimatedPrice}
                        </span>
                        <span className="text-sm text-gray-500"> /visit</span>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex gap-2 pt-0">
                {provider.category === 'Plumber' ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => navigate(`/user/provider/${provider._id}`)}
                    >
                      Show Profile
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      onClick={() => handleBookNow(provider)}
                    >
                      Book
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCall(provider.phone)}
                      className="flex-1"
                    >
                      <Phone className="h-4 w-4 mr-1" />
                      Call
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleWhatsApp(provider.phone, provider.name)}
                      className="flex-1"
                    >
                      <MessageCircle className="h-4 w-4 mr-1" />
                      WhatsApp
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => handleBookNow(provider)}
                      className="flex-1"
                    >
                      Book Now
                    </Button>
                  </>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Booking Confirmation Dialog */}
      <Dialog open={bookingDialogOpen} onOpenChange={setBookingDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Booking</DialogTitle>
          </DialogHeader>
          {selectedProvider && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16">
                  <AvatarFallback>
                    {selectedProvider.name.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="font-semibold text-lg">{selectedProvider.name}</h3>
                  <p className="text-sm text-gray-600">{selectedProvider.category}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                    <span className="text-sm">{selectedProvider.rating?.toFixed(1)}</span>
                  </div>
                </div>
              </div>
              <p className="text-sm text-gray-600">
                You're about to book {selectedProvider.name} for {selectedProvider.category} service.
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setBookingDialogOpen(false)} className="flex-1">
                  Cancel
                </Button>
                <Button onClick={proceedToBooking} className="flex-1">
                  Proceed
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BrowseServices;
