import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Star, MapPin, Phone, MessageCircle, CheckCircle, Award, Clock, DollarSign, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { mockUsers, mockServiceHistory } from '@/data/mockData';
import { toast } from 'sonner';

export const ProviderProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);
  const [scheduledTime, setScheduledTime] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const provider = mockUsers.find((u) => u.id === id && u.role === 'provider');

  if (!provider) {
    return (
      <div className="container mx-auto px-4 py-12 text-center">
        <h1 className="text-2xl font-bold mb-4">Provider not found</h1>
        <Button onClick={() => navigate('/')}>Back to Home</Button>
      </div>
    );
  }

  const providerHistory = mockServiceHistory.filter((sh) => sh.providerId === id);

  const handleBooking = () => {
    if (!scheduledTime || !address) {
      toast.error('Please fill in all required fields');
      return;
    }
    toast.success('Booking request sent! Waiting for provider confirmation.');
    setBookingDialogOpen(false);
    navigate('/bookings');
  };

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(provider.address || '')}`;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header Card */}
        <Card className="mb-6">
          <CardContent className="p-8">
            <div className="flex flex-col md:flex-row gap-6">
              <div className="flex-1">
                <div className="flex items-start gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <h1 className="text-3xl font-bold">{provider.shopName}</h1>
                      {provider.verified && <CheckCircle className="h-6 w-6 text-primary" />}
                    </div>
                    <Badge variant="secondary" className="text-sm">
                      {provider.category}
                    </Badge>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-4">
                  <div className="flex items-center gap-1">
                    <Star className="h-5 w-5 fill-warning text-warning" />
                    <span className="text-xl font-semibold">{provider.rating}</span>
                  </div>
                  <span className="text-muted-foreground">
                    ({provider.completedJobs} jobs completed)
                  </span>
                </div>

                <div className="space-y-3 mb-6">
                  <div className="flex items-center gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground" />
                    <span>{provider.address}</span>
                    <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                      <Button variant="link" size="sm" className="p-0 h-auto">
                        <ExternalLink className="h-4 w-4 mr-1" />
                        View on Maps
                      </Button>
                    </a>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="h-5 w-5 text-muted-foreground" />
                    <span>{provider.phone}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-muted-foreground" />
                    <span>Response Time: {provider.responseTime}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <DollarSign className="h-5 w-5 text-muted-foreground" />
                    <span className="font-semibold text-primary">₹{provider.estimatedPrice} estimated</span>
                  </div>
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
                <Dialog open={bookingDialogOpen} onOpenChange={setBookingDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="lg" className="w-full">
                      Book Service
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Book {provider.shopName}</DialogTitle>
                      <DialogDescription>
                        Fill in the details to request a booking
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label htmlFor="time">Preferred Date & Time</Label>
                        <Input
                          id="time"
                          type="datetime-local"
                          value={scheduledTime}
                          onChange={(e) => setScheduledTime(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="address">Service Address</Label>
                        <Input
                          id="address"
                          placeholder="Enter your address"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="notes">Additional Notes</Label>
                        <Textarea
                          id="notes"
                          placeholder="Describe your issue..."
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </div>
                      <div className="bg-muted p-3 rounded-lg">
                        <p className="text-sm">
                          <span className="font-semibold">Estimated Price:</span> ₹{provider.estimatedPrice}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" className="flex-1" onClick={() => setBookingDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button className="flex-1" onClick={handleBooking}>
                        Confirm Booking
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>

                <Button variant="outline" size="lg" className="w-full">
                  <MessageCircle className="h-5 w-5 mr-2" />
                  Chat
                </Button>
                <Button variant="outline" size="lg" className="w-full">
                  <Phone className="h-5 w-5 mr-2" />
                  Call Now
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Specialization */}
          <Card>
            <CardHeader>
              <CardTitle>Specialization</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">{provider.specialization}</p>
            </CardContent>
          </Card>

          {/* Achievements */}
          <Card>
            <CardHeader>
              <CardTitle>Achievements & Stats</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Completed Jobs</span>
                <span className="font-semibold">{provider.completedJobs}</span>
              </div>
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
                {providerHistory.map((history) => (
                  <div key={history.id}>
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-semibold">{history.serviceType}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(history.completedDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 fill-warning text-warning" />
                        <span className="font-semibold">{history.rating}</span>
                      </div>
                    </div>
                    <p className="text-muted-foreground mb-2">{history.feedback}</p>
                    <p className="text-sm font-semibold text-primary">₹{history.cost}</p>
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
