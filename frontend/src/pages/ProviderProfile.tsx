import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Star, MapPin, Phone, MessageCircle, CheckCircle, Award } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import api from '@/lib/api';
import { toast } from 'sonner';

export const ProviderProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [provider, setProvider] = useState<any | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);

  useEffect(() => {
    const loadProvider = async () => {
      try {
        const { data } = await api.get(`/api/users/providers/${id}`);
        setProvider(data?.data || data);
      } catch (e) {
        console.error('Failed to load provider', e);
      }
    };
    if (id) loadProvider();
  }, [id]);

  useEffect(() => {
    const loadReviews = async () => {
      try {
        const { data } = await api.get(`/api/users/providers/${id}/reviews`);
        setReviews(data?.data || []);
      } catch (e) {
        setReviews([]);
      }
    };
    if (id) loadReviews();
  }, [id]);

  if (!provider) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <h1 className="text-2xl font-bold mb-4">Provider not found</h1>
        <Button onClick={() => navigate('/')}>Back to Home</Button>
      </div>
    );
  }

  const providerHistory = reviews;
  const completedJobsCount = typeof provider.completedJobs === 'number' && provider.completedJobs > 0
    ? provider.completedJobs
    : providerHistory.length;
  const displayAddress = typeof provider.address === 'string' && provider.address.trim().length > 0
    ? provider.address
    : 'N/A';
  const normalizedPhone = typeof provider.phone === 'string' ? provider.phone.replace(/\D/g, '') : '';

  const isMobileDevice = () => {
    if (typeof navigator === 'undefined') return false;
    return /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  };

  const handleCall = () => {
    if (!provider.phone) {
      toast.error('Phone number unavailable for this provider');
      return;
    }

    const telTarget = normalizedPhone || provider.phone;
    if (typeof window !== 'undefined') {
      window.location.href = `tel:${telTarget}`;
    }
  };

  const handleChat = () => {
    if (!provider.phone && !provider.email) {
      toast.error('No contact options available for this provider yet');
      return;
    }

    if (isMobileDevice()) {
      if (!normalizedPhone) {
        toast.error('Phone number unavailable for messaging');
        return;
      }
      const whatsappUrl = `https://wa.me/${normalizedPhone}`;
      try {
        if (typeof window === 'undefined') {
          return;
        }
        const opened = window.open(whatsappUrl, '_blank');
        if (!opened && typeof window !== 'undefined') {
          window.location.href = `sms:${normalizedPhone}`;
        }
      } catch (error) {
        if (typeof window !== 'undefined') {
          window.location.href = `sms:${normalizedPhone}`;
        }
      }
    } else {
      if (provider.email) {
        const subject = encodeURIComponent('Service enquiry via Trusty Town');
        const body = encodeURIComponent(`Hi ${provider.name || provider.shopName || ''},\n\nI would like to know more about your services.`);
        const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(provider.email)}&su=${subject}&body=${body}`;

        if (typeof window !== 'undefined') {
          const newTab = window.open(gmailUrl, '_blank', 'noopener=yes');
          if (!newTab) {
            toast({
              title: 'Pop-up blocked',
              description: 'Please allow pop-ups to start a chat in Gmail.',
              variant: 'destructive',
            });
          }
        }
      } else if (normalizedPhone) {
        toast({
          title: 'Email unavailable',
          description: 'Try calling this provider directly instead.',
          variant: 'destructive',
        });
      }
    }
  };

  

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header Card */
        }
        <Card className="mb-6">
          <CardContent className="p-8">
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex-1">
                <div className="flex items-start gap-3 mb-4">
                  <div>
                    <div className="flex flex-col mb-2">
                      <h1 className="text-3xl font-bold">{provider.shopName}</h1>
                      {provider.name && (
                        <span className="text-muted-foreground">{provider.name}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {provider.verified && <CheckCircle className="h-6 w-6 text-primary" />}
                      <Badge variant="secondary" className="text-sm">
                        {provider.category}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-4">
                  <div className="flex items-center gap-1">
                    <Star className="h-5 w-5 fill-warning text-warning" />
                    <span className="text-xl font-semibold">{provider.rating}</span>
                  </div>
                  <span className="text-muted-foreground">
                    ({completedJobsCount} jobs completed)
                  </span>
                </div>

                <div className="space-y-3 mb-6">
                  <div className="flex items-center gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground" />
                    <span>{displayAddress}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="h-5 w-5 text-muted-foreground" />
                    <span>{provider.phone}</span>
                  </div>
                  {/* Response time removed as requested */}
                </div>

                {provider.badges && provider.badges.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-6">
                    {provider.badges.map((badge, idx) => (
                      <Badge key={idx} variant="outline" className="gap-1">
                        <Award className="h-3 w-3" />
                        {badge}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="md:w-64 space-y-3">
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() =>
                    navigate(`/user/bookings/new?providerId=${provider._id}`, {
                      state: { provider },
                    })
                  }
                >
                  Book Service
                </Button>

                <Button variant="outline" size="lg" className="w-full" onClick={handleChat}>
                  <MessageCircle className="h-5 w-5 mr-2" />
                  Chat
                </Button>
                <Button variant="outline" size="lg" className="w-full" onClick={handleCall}>
                  <Phone className="h-5 w-5 mr-2" />
                  Call Now
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6">
          {/* Achievements */}
          <Card>
            <CardHeader>
              <CardTitle>Achievements & Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {completedJobsCount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Completed Jobs</span>
                  <span className="font-semibold">{completedJobsCount}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground">Average Rating</span>
                <span className="font-semibold">{provider.rating}/5.0</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Referral Points</span>
                <span className="font-semibold">{provider.referralPoints}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Verified Provider</span>
                <CheckCircle className="h-5 w-5 text-success" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Past Services & Feedback */}
        {providerHistory.length > 0 && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Past Services & User Feedback</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {providerHistory.map((history: any) => (
                  <div key={history.id}>
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-semibold">{history.serviceType}</p>
                        {history.userName && (
                          <p className="text-sm text-muted-foreground">Reviewed by {history.userName}</p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          {new Date(history.completedDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 fill-warning text-warning" />
                        <span className="font-semibold">{history.rating}</span>
                      </div>
                    </div>
                    {history.feedback && (
                      <p className="text-muted-foreground mb-2">{history.feedback}</p>
                    )}
                    {history.warrantyInfo && (
                      <Badge variant="outline" className="mt-2">
                        {history.warrantyInfo}
                      </Badge>
                    )}
                    <Separator className="mt-4" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};
