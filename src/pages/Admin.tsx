import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { mockUsers, mockBookings, mockServiceHistory } from '@/data/mockData';
import { Users, Briefcase, TrendingUp, Award, CheckCircle, Clock, XCircle } from 'lucide-react';
import { toast } from 'sonner';

export const Admin = () => {
  const [bookings, setBookings] = useState(mockBookings);

  const allUsers = mockUsers.filter((u) => u.role === 'user');
  const allProviders = mockUsers.filter((u) => u.role === 'provider');

  const totalBookings = bookings.length;
  const pendingBookings = bookings.filter((b) => b.status === 'pending').length;
  const confirmedBookings = bookings.filter((b) => b.status === 'confirmed').length;
  const completedBookings = bookings.filter((b) => b.status === 'completed').length;

  const handleReassign = (bookingId: string) => {
    toast.success('Booking reassigned successfully');
  };

  const handleCancel = (bookingId: string) => {
    setBookings(bookings.map(b => b.id === bookingId ? { ...b, status: 'declined' as const } : b));
    toast.success('Booking cancelled');
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">Admin Dashboard</h1>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{allUsers.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Providers</CardTitle>
              <Briefcase className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{allProviders.length}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Bookings</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalBookings}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {pendingBookings} pending · {completedBookings} completed
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Referral Points</CardTitle>
              <Award className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {allProviders.reduce((sum, p) => sum + (p.referralPoints || 0), 0)}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="providers" className="space-y-4">
          <TabsList>
            <TabsTrigger value="providers">Providers</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="bookings">Bookings</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          <TabsContent value="providers" className="space-y-4">
            {allProviders.map((provider) => (
              <Card key={provider.id}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-lg font-semibold">{provider.shopName}</h3>
                        {provider.verified && <CheckCircle className="h-5 w-5 text-primary" />}
                      </div>
                      <Badge variant="secondary" className="mb-2">
                        {provider.category}
                      </Badge>
                      <div className="grid grid-cols-2 gap-4 mt-3 text-sm">
                        <div>
                          <span className="text-muted-foreground">Completed Jobs:</span>
                          <span className="ml-2 font-semibold">{provider.completedJobs}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Rating:</span>
                          <span className="ml-2 font-semibold">{provider.rating}/5</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Referral Points:</span>
                          <span className="ml-2 font-semibold">{provider.referralPoints}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Contact:</span>
                          <span className="ml-2">{provider.phone}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="users" className="space-y-4">
            {allUsers.map((user) => (
              <Card key={user.id}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-lg font-semibold mb-1">{user.name}</h3>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                      <p className="text-sm text-muted-foreground">{user.phone}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="bookings" className="space-y-4">
            {bookings.map((booking) => {
              const provider = mockUsers.find((u) => u.id === booking.providerId);
              const user = mockUsers.find((u) => u.id === booking.userId);

              return (
                <Card key={booking.id}>
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold mb-1">{booking.serviceType}</h3>
                        <p className="text-sm text-muted-foreground">
                          Provider: {provider?.shopName} | User: {user?.name}
                        </p>
                      </div>
                      <Badge
                        className={
                          booking.status === 'completed'
                            ? 'bg-success'
                            : booking.status === 'pending'
                            ? 'bg-warning'
                            : 'bg-primary'
                        }
                      >
                        {booking.status}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm mb-4">
                      <div>
                        <Clock className="h-4 w-4 inline mr-1 text-muted-foreground" />
                        {new Date(booking.scheduledTime).toLocaleString()}
                      </div>
                      <div>Price: ₹{booking.estimatedPrice}</div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleReassign(booking.id)}>
                        Reassign
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleCancel(booking.id)}
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Cancel
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </TabsContent>

          <TabsContent value="reports" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Booking Statistics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Total Bookings</span>
                    <span className="font-semibold">{totalBookings}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Pending</span>
                    <Badge variant="outline">{pendingBookings}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Confirmed</span>
                    <Badge variant="outline">{confirmedBookings}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Completed</span>
                    <Badge variant="outline" className="text-success">
                      {completedBookings}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Provider Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {allProviders.map((provider) => (
                    <div key={provider.id} className="flex justify-between items-center">
                      <span>{provider.shopName}</span>
                      <div className="flex gap-4 text-sm">
                        <span className="text-muted-foreground">
                          {provider.completedJobs} jobs
                        </span>
                        <span className="font-semibold">{provider.rating}★</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};
