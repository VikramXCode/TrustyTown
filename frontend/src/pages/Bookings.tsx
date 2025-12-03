import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Clock, MapPin, DollarSign, User } from 'lucide-react';
import { toast } from 'sonner';
import api from '@/lib/api';

const statusColors: Record<string, string> = {
  pending: 'bg-warning text-warning-foreground',
  confirmed: 'bg-primary text-primary-foreground',
  working: 'bg-secondary text-secondary-foreground',
  completed: 'bg-success text-success-foreground',
  declined: 'bg-destructive text-destructive-foreground',
};

export const Bookings = () => {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBookings = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/api/bookings');
      setBookings(data?.data || data || []);
    } catch (e) {
      console.error('Failed to fetch bookings', e);
      toast.error('Failed to load bookings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadBookings(); }, []);

  const cancelBooking = async (bookingId: string) => {
    try {
      await api.patch(`/api/bookings/${bookingId}/status`, { status: 'cancelled' });
      setBookings((prev) => prev.map((b) => b._id === bookingId ? { ...b, status: 'cancelled' } : b));
      toast.success('Booking cancelled');
    } catch (e) {
      console.error('Failed to cancel booking', e);
      toast.error('Failed to cancel booking');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">My Bookings</h1>

        <div className="space-y-4">
          {loading ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">Loading...</p>
              </CardContent>
            </Card>
          ) : bookings.map((booking: any) => {
            const provider = booking.provider;

            return (
              <Card key={booking._id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-xl">{booking.serviceType}</CardTitle>
                      <p className="text-muted-foreground mt-1">{provider?.shopName || provider?.name}</p>
                    </div>
                    <Badge className={statusColors[booking.status]}>
                      {booking.status.toUpperCase()}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid md:grid-cols-2 gap-4 mb-4">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{new Date(booking.scheduledTime).toLocaleString()}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm">{booking.address}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-semibold">₹{booking.estimatedPrice}</span>
                        <span className="text-xs text-muted-foreground">
                          ({booking.estimatedDuration} mins)
                        </span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {booking.notes && (
                        <div>
                          <p className="text-sm font-semibold mb-1">Notes:</p>
                          <p className="text-sm text-muted-foreground">{booking.notes}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Workflow Actions */}
                  <div className="flex gap-2 flex-wrap">
                    {['pending', 'confirmed'].includes(booking.status) && (
                      <Button size="sm" variant="destructive" onClick={() => cancelBooking(booking._id)}>
                        Cancel Booking
                      </Button>
                    )}
                    {booking.status === 'completed' && (
                      <Badge variant="outline" className="text-success">Service Completed</Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {bookings.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">No bookings yet</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
