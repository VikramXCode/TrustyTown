import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { mockBookings, mockUsers, BookingStatus } from '@/data/mockData';
import { Clock, MapPin, DollarSign, User } from 'lucide-react';
import { toast } from 'sonner';

const statusColors: Record<BookingStatus, string> = {
  pending: 'bg-warning text-warning-foreground',
  confirmed: 'bg-primary text-primary-foreground',
  working: 'bg-secondary text-secondary-foreground',
  completed: 'bg-success text-success-foreground',
  declined: 'bg-destructive text-destructive-foreground',
};

export const Bookings = () => {
  const [bookings, setBookings] = useState(mockBookings);

  const handleStatusUpdate = (bookingId: string, newStatus: BookingStatus) => {
    setBookings(bookings.map(b => b.id === bookingId ? { ...b, status: newStatus } : b));
    toast.success(`Booking status updated to ${newStatus}`);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">My Bookings</h1>

        <div className="space-y-4">
          {bookings.map((booking) => {
            const provider = mockUsers.find((u) => u.id === booking.providerId);
            const user = mockUsers.find((u) => u.id === booking.userId);

            return (
              <Card key={booking.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-xl">{booking.serviceType}</CardTitle>
                      <p className="text-muted-foreground mt-1">{provider?.shopName}</p>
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
                        <span className="text-sm">
                          {new Date(booking.scheduledTime).toLocaleString()}
                        </span>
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
                    {booking.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleStatusUpdate(booking.id, 'confirmed')}
                        >
                          Confirm
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleStatusUpdate(booking.id, 'declined')}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                    {booking.status === 'confirmed' && (
                      <Button
                        size="sm"
                        onClick={() => handleStatusUpdate(booking.id, 'working')}
                      >
                        Start Work
                      </Button>
                    )}
                    {booking.status === 'working' && (
                      <Button
                        size="sm"
                        onClick={() => handleStatusUpdate(booking.id, 'completed')}
                      >
                        Mark Complete
                      </Button>
                    )}
                    {booking.status === 'completed' && (
                      <Badge variant="outline" className="text-success">
                        Service Completed
                      </Badge>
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
