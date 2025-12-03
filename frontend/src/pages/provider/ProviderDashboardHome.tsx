import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar, Clock, User, MapPin, TrendingUp, Star, CheckCircle, AlertCircle, Bell, Timer } from 'lucide-react';
import api from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const ProviderDashboardHome = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  type DashboardStats = {
    totalJobs: number;
    pendingRequests: number;
    totalEarnings: number;
    averageRating: number;
  };

  type UpcomingBooking = {
    _id: string;
    user?: { name?: string } | null;
    serviceType: string;
    scheduledTime: string;
    estimatedDuration: number;
    status: string;
    address: string;
    workDetails?: {
      description?: string;
      itemsUsed?: Array<{ name?: string; cost?: number }>;
    } | null;
  };

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [upcomingBookings, setUpcomingBookings] = useState<UpcomingBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [bookingToConfirm, setBookingToConfirm] = useState<UpcomingBooking | null>(null);
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get('/api/provider/dashboard/stats');
        const data = res.data?.data;
        if (!mounted) return;
        setStats({
          totalJobs: data?.totalJobs || 0,
          pendingRequests: data?.pendingRequests || 0,
          totalEarnings: data?.totalEarnings || 0,
          averageRating: data?.averageRating || 0,
        });
        setUpcomingBookings(data?.upcomingBookings || []);
      } catch (err: any) {
        toast({ title: 'Failed to load dashboard', description: err?.response?.data?.message || 'Please try again later.' });
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => { mounted = false; };
  }, [toast]);

  const openConfirmDialog = (booking: UpcomingBooking) => {
    setBookingToConfirm(booking);
    const defaultDuration = booking.estimatedDuration && booking.estimatedDuration > 0
      ? booking.estimatedDuration.toString()
      : '60';
    setDurationMinutes(defaultDuration);
    setConfirmDialogOpen(true);
  };
  const declineBooking = async (id: string) => updateBookingStatus(id, 'declined', 'Booking declined');
  const markWorking = async (id: string) => updateBookingStatus(id, 'working', 'Marked as working');
  const completeJob = async (id: string) => updateBookingStatus(id, 'completed', 'Job completed');
  const openWorkDetails = (id: string) => {
    navigate('/provider/bookings', { state: { openWorkDetailsFor: id } });
  };

  const updateBookingStatus = async (id: string, status: string, successMsg: string, extra?: Record<string, any>) => {
    setUpdatingId(id);
    try {
      const res = await api.patch(`/api/provider/bookings/${id}/status`, { status, ...(extra || {}) });
      const updated = res.data?.data;
      setUpcomingBookings((prev) =>
        prev
          .map((b) => (b._id === id ? { ...b, status: updated?.status || status } : b))
          // Filter out completed/declined from upcoming list
          .filter((b) => ['pending', 'confirmed', 'working'].includes(b.status))
      );
      toast({ title: successMsg });
      // refresh stats counters (pendingRequests etc.)
      try {
        const r = await api.get('/api/provider/dashboard/stats');
        const d = r.data?.data;
        setStats({
          totalJobs: d?.totalJobs || 0,
          pendingRequests: d?.pendingRequests || 0,
          totalEarnings: d?.totalEarnings || 0,
          averageRating: d?.averageRating || 0,
        });
      } catch {}
      return true;
    } catch (err: any) {
      toast({ title: 'Update failed', description: err?.response?.data?.message || 'Please try again.' });
      return false;
    } finally {
      setUpdatingId(null);
    }
  };

  const handleConfirmSubmit = async () => {
    if (!bookingToConfirm) return;
    const minutes = parseInt(durationMinutes, 10);
    if (!minutes || Number.isNaN(minutes) || minutes <= 0) {
      toast({
        title: 'Enter a valid duration',
        description: 'Duration must be a positive number of minutes.',
      });
      return;
    }

    setConfirmSubmitting(true);
    const success = await updateBookingStatus(bookingToConfirm._id, 'confirmed', 'Booking confirmed', { durationMinutes: minutes });
    setConfirmSubmitting(false);
    if (!success) {
      return;
    }
    setConfirmDialogOpen(false);
    setBookingToConfirm(null);
    setDurationMinutes('60');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-amber-500';
      case 'confirmed':
        return 'bg-blue-500';
      case 'working':
        return 'bg-yellow-500';
      case 'completed':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusLabel = (status: string) => {
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Jobs</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalJobs ?? (loading ? '—' : 0)}</div>
            <p className="text-xs text-muted-foreground">Completed all-time</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Requests</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.pendingRequests ?? (loading ? '—' : 0)}</div>
            <p className="text-xs text-muted-foreground">Requires your attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Earnings</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">₹{(stats?.totalEarnings ?? 0).toLocaleString()}</div>
            <p className="text-xs text-muted-foreground">Sum of completed jobs</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Average Rating</CardTitle>
            <Star className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold flex items-center gap-1">
              {stats?.averageRating?.toFixed?.(1) ?? (loading ? '—' : '0.0')}
              <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
            </div>
            <p className="text-xs text-muted-foreground">From recent bookings</p>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Bookings */}
      <Card>
        <CardHeader>
          <CardTitle>Upcoming Bookings</CardTitle>
          <CardDescription>Manage your upcoming service requests</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading && (
            <div className="text-sm text-muted-foreground">Loading...</div>
          )}
          {!loading && upcomingBookings.length === 0 && (
            <div className="text-sm text-muted-foreground">No upcoming bookings.</div>
          )}
          {upcomingBookings.map((booking) => (
            <Card key={booking._id} className="overflow-hidden">
              <div className={`h-1 ${getStatusColor(booking.status)}`} />
              <CardContent className="pt-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-3 flex-1">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <span className="font-semibold">{booking.user?.name || 'Customer'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Badge variant="outline">{booking.serviceType}</Badge>
                          <Badge className={getStatusColor(booking.status)}>
                            {getStatusLabel(booking.status)}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>{new Date(booking.scheduledTime).toLocaleDateString()}</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        <span>
                          {new Date(booking.scheduledTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {` (${booking.estimatedDuration} min)`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground sm:col-span-2">
                        <MapPin className="h-4 w-4" />
                        <span>{booking.address}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 lg:flex-col">
                    {booking.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          className="flex-1 lg:flex-none"
                          onClick={() => openConfirmDialog(booking)}
                          disabled={updatingId === booking._id}
                        >
                          Confirm
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1 lg:flex-none" onClick={() => declineBooking(booking._id)} disabled={updatingId === booking._id}>
                          {updatingId === booking._id ? 'Updating...' : 'Decline'}
                        </Button>
                      </>
                    )}
                    {booking.status === 'confirmed' && (
                      <Button size="sm" variant="default" className="flex-1 lg:flex-none" onClick={() => markWorking(booking._id)} disabled={updatingId === booking._id}>
                        {updatingId === booking._id ? 'Updating...' : 'Mark as Working'}
                      </Button>
                    )}
                    {booking.status === 'working' && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1 lg:flex-none"
                          onClick={() => openWorkDetails(booking._id)}
                        >
                          {booking.workDetails ? 'View Work Details' : 'Add Work Details'}
                        </Button>
                        <Button
                          size="sm"
                          variant="default"
                          className="flex-1 lg:flex-none bg-green-600 hover:bg-green-700"
                          onClick={() => completeJob(booking._id)}
                          disabled={updatingId === booking._id}
                        >
                          {updatingId === booking._id ? 'Updating...' : 'Complete Job'}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>Frequently used actions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Button variant="outline" className="h-20 flex flex-col gap-2" onClick={() => navigate('/provider/bookings')}>
              <Calendar className="h-5 w-5" />
              <span>View Calendar</span>
            </Button>
            <Button variant="outline" className="h-20 flex flex-col gap-2" onClick={() => navigate('/provider/earnings')}>
              <TrendingUp className="h-5 w-5" />
              <span>View Earnings</span>
            </Button>
            <Button variant="outline" className="h-20 flex flex-col gap-2" onClick={() => navigate('/provider/notifications')}>
              <Bell className="h-5 w-5" />
              <span>View Notifications</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={confirmDialogOpen}
        onOpenChange={(open) => {
          if (!open && confirmSubmitting) {
            return;
          }
          setConfirmDialogOpen(open);
          if (!open) {
            setBookingToConfirm(null);
            setDurationMinutes('60');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Booking & Set Duration</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Tell customers how long you expect to be busy so new requests are scheduled correctly.
            </p>
            <div className="space-y-2">
              <Label htmlFor="confirm-duration">Busy duration (minutes)</Label>
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-muted-foreground" />
                <Input
                  id="confirm-duration"
                  type="number"
                  min={5}
                  max={1440}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  disabled={confirmSubmitting}
                />
              </div>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (confirmSubmitting) return;
                setConfirmDialogOpen(false);
                setBookingToConfirm(null);
                setDurationMinutes('60');
              }}
              disabled={confirmSubmitting}
            >
              Cancel
            </Button>
            <Button onClick={handleConfirmSubmit} disabled={confirmSubmitting}>
              {confirmSubmitting ? 'Confirming...' : 'Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
