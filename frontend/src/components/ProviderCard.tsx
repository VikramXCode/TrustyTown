import { Star, MapPin, Clock, Phone, MessageCircle, CheckCircle } from 'lucide-react';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { User } from '@/data/mockData';
import { useNavigate } from 'react-router-dom';

interface ProviderCardProps {
  provider: User;
}

export const ProviderCard = ({ provider }: ProviderCardProps) => {
  const navigate = useNavigate();

  return (
    <Card className="overflow-hidden transition-all hover:shadow-lg hover:scale-[1.02] duration-300">
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-lg font-semibold">{provider.shopName}</h3>
              {provider.verified && (
                <CheckCircle className="h-5 w-5 text-primary" />
              )}
            </div>
            <Badge variant="secondary" className="mb-2">
              {provider.category}
            </Badge>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1 mb-1">
              <Star className="h-4 w-4 fill-warning text-warning" />
              <span className="font-semibold">{provider.rating}</span>
            </div>
            <p className="text-xs text-muted-foreground">{provider.completedJobs} jobs</p>
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="h-4 w-4" />
            <span className="truncate">{provider.address}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>Response: {provider.responseTime}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Phone className="h-4 w-4" />
            <span>{provider.phone}</span>
          </div>
        </div>

        <div className="mt-3">
          <p className="text-sm text-muted-foreground line-clamp-2">{provider.specialization}</p>
        </div>

        {provider.badges && provider.badges.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-3">
            {provider.badges.map((badge, idx) => (
              <Badge key={idx} variant="outline" className="text-xs">
                {badge}
              </Badge>
            ))}
          </div>
        )}

        <div className="mt-4 pt-4 border-t">
          <p className="text-lg font-semibold text-primary">
            ₹{provider.estimatedPrice} <span className="text-sm font-normal text-muted-foreground">estimated</span>
          </p>
        </div>
      </CardContent>

      <CardFooter className="p-6 pt-0 gap-2">
        <Button 
          className="flex-1" 
          onClick={() => navigate(`/provider/${provider.id}`)}
        >
          View Profile
        </Button>
        <Button variant="outline" size="icon">
          <MessageCircle className="h-4 w-4" />
        </Button>
      </CardFooter>
    </Card>
  );
};
