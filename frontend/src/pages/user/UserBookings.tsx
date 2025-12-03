import { useState, useEffect, useMemo, useCallback } from 'react';
import { Calendar as CalendarIcon, Clock, MapPin, Star, FileText, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useSocket } from '@/contexts/SocketContext';
import api from '@/lib/api';
import { format } from 'date-fns';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  HOURS,
  MINUTE_SEGMENTS,
  MERIDIEMS,
  createISTDateTime,
  roundToNextQuarterIST,
  formatISTTime,
  splitISTDateTime,
  isDateBeforeTodayIST,
} from '@/lib/timeSlots';

interface RescheduleRequest {
  requestedBy: 'user' | 'provider';
  proposedTime: string;
  reason?: string;
  status?: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'applied';
  requestedAt?: string;
  referral?: {
    provider?: {
      _id?: string;
      name?: string;
      shopName?: string;
      category?: string;
      rating?: number;
    };
    providerName?: string;
    providerShopName?: string;
    providerCategory?: string;
    providerRating?: number;
    commissionPercent?: number;
    isPinned?: boolean;
  };
}

interface RescheduleHistoryEntry {
  requestedBy: 'user' | 'provider';
  responseBy?: 'user' | 'provider' | 'system';
  from?: string;
  to?: string;
  reason?: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'applied';
  requestedAt?: string;
  respondedAt?: string;
  responseNote?: string;
  referral?: RescheduleRequest['referral'];
}

interface Booking {
  _id: string;
  provider?: {
    _id?: string;
    name?: string;
    shopName?: string;
    phone?: string;
    email?: string;
    address?: string;
    category?: string;
    rating?: number;
    completedJobs?: number;
  };
  serviceType: string;
  scheduledTime: string;
  address: string;
  estimatedDuration: number;
  estimatedPrice: number;
  finalPrice?: number;
  status: 'pending' | 'confirmed' | 'working' | 'completed' | 'declined' | 'cancelled';
  notes?: string;
  rating?: number;
  review?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt?: string;
  workDetails?: {
    description: string;
    itemsUsed: { name: string; cost: number }[];
    laborCost: number;
    totalCost: number;
    images?: string[];
  };
  reschedule?: RescheduleRequest | null;
  rescheduleHistory?: RescheduleHistoryEntry[];
}

const STATUS_PRIORITY: Record<Booking['status'], number> = {
  pending: 0,
  working: 1,
  confirmed: 2,
  completed: 3,
  declined: 4,
  cancelled: 4,
};

const UserBookings = () => {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [bookingToCancel, setBookingToCancel] = useState<string | null>(null);
  const [rescheduleDialogOpen, setRescheduleDialogOpen] = useState(false);
  const [rescheduleBooking, setRescheduleBooking] = useState<Booking | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<Date | undefined>(undefined);
  const [rescheduleHour, setRescheduleHour] = useState<string | undefined>(undefined);
  const [rescheduleMinute, setRescheduleMinute] = useState<number | undefined>(undefined);
  const [rescheduleMeridiem, setRescheduleMeridiem] = useState<'AM' | 'PM' | undefined>(undefined);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const [rescheduleActionLoading, setRescheduleActionLoading] = useState<string | null>(null);
  const [rescheduleBusyWindows, setRescheduleBusyWindows] = useState<Array<{ start: string; end: string }>>([]);
  const [rescheduleDatePickerOpen, setRescheduleDatePickerOpen] = useState(false);
  const { toast } = useToast();
  const { socket } = useSocket();
  const navigate = useNavigate();

  useEffect(() => {
    fetchBookings();

    // Listen for real-time booking updates
    if (socket) {
      socket.on('bookingUpdate', (updatedBooking: Booking) => {
        setBookings(prev => {
          const exists = prev.some((b) => b._id === updatedBooking._id);
          if (exists) {
            return prev.map((b) => (b._id === updatedBooking._id ? updatedBooking : b));
          }
          return [updatedBooking, ...prev];
        });
        
        toast({
          title: 'Booking Updated',
          description: `Your booking status changed to ${updatedBooking.status}`,
        });
      });
    }

    return () => {
      if (socket) {
        socket.off('bookingUpdate');
      }
    };
  }, [socket]);

  const fetchBookings = async () => {
    try {
      const response = await api.get('/api/bookings');
      const payload = response.data?.data || response.data;
      setBookings(payload);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load bookings',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  };

  const rescheduleBusyIntervals = useMemo(
    () => rescheduleBusyWindows
      .map((window) => {
        const start = new Date(window.start).getTime();
        const end = new Date(window.end).getTime();
        if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
          return null;
        }
        return { start, end };
      })
      .filter((range): range is { start: number; end: number } => range !== null),
    [rescheduleBusyWindows]
  );

  const rescheduleHour24 = useMemo(() => {
    if (!rescheduleHour || !rescheduleMeridiem) return null;
    let hour = Number(rescheduleHour);
    if (Number.isNaN(hour)) return null;
    if (hour === 12) hour = 0;
    if (rescheduleMeridiem === 'PM') hour += 12;
    return hour;
  }, [rescheduleHour, rescheduleMeridiem]);

  const isRescheduleMinuteDisabled = useCallback((minute: number) => {
    if (!rescheduleDate || rescheduleHour24 === null || !rescheduleMeridiem) return true;
    const slotDateTime = createISTDateTime(rescheduleDate, rescheduleHour24, minute);
    const slotMs = slotDateTime.getTime();
    if (slotDateTime <= new Date()) return true;
    return rescheduleBusyIntervals.some((range) => slotMs >= range.start && slotMs < range.end);
  }, [rescheduleBusyIntervals, rescheduleDate, rescheduleHour24, rescheduleMeridiem]);

  const rescheduleMinuteStates = useMemo(() => MINUTE_SEGMENTS.map((segment) => ({
    segment,
    disabled: isRescheduleMinuteDisabled(segment),
  })), [isRescheduleMinuteDisabled]);

  const rescheduleAllMinutesDisabled = useMemo(() => {
    if (rescheduleHour24 === null) return false;
    return rescheduleMinuteStates.every((state) => state.disabled);
  }, [rescheduleMinuteStates, rescheduleHour24]);

  const rescheduleNextFreeMessage = useMemo(() => {
    if (!rescheduleDate || rescheduleHour24 === null) return null;

    const hourStartDate = createISTDateTime(rescheduleDate, rescheduleHour24, 0);
    const hourEndBoundary = createISTDateTime(rescheduleDate, rescheduleHour24, 59).getTime() + 60_000;

    const nowMs = Date.now();
    if (hourEndBoundary <= nowMs) {
      return 'This hour has already passed.';
    }

    const relevant = rescheduleBusyIntervals
      .filter((range) => range.end > hourStartDate.getTime() && range.start < hourEndBoundary)
      .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));

    let candidateDate = roundToNextQuarterIST(new Date(Math.max(hourStartDate.getTime(), nowMs)));
    let candidateMs = candidateDate.getTime();

    for (const range of relevant) {
      const overlapStart = Math.max(range.start, hourStartDate.getTime());
      const overlapEnd = Math.min(range.end, hourEndBoundary);

      if (candidateMs < overlapStart) {
        break;
      }

      if (candidateMs >= overlapStart && candidateMs < overlapEnd) {
        candidateDate = roundToNextQuarterIST(new Date(overlapEnd));
        candidateMs = candidateDate.getTime();
      }
    }

    if (candidateMs >= hourEndBoundary) {
      return 'No availability remaining in this hour.';
    }

    if (candidateMs === hourStartDate.getTime()) {
      return 'Provider is free at the start of this hour.';
    }

    return `Provider is next free after ${formatISTTime(new Date(candidateMs))}.`;
  }, [rescheduleBusyIntervals, rescheduleDate, rescheduleHour24]);

  useEffect(() => {
    if (!rescheduleHour) {
      setRescheduleMeridiem(undefined);
      setRescheduleMinute(undefined);
    }
  }, [rescheduleHour]);

  useEffect(() => {
    if (!rescheduleMeridiem) {
      setRescheduleMinute(undefined);
    }
  }, [rescheduleMeridiem]);

  useEffect(() => {
    if (rescheduleMinute === undefined) return;
    if (isRescheduleMinuteDisabled(rescheduleMinute)) {
      setRescheduleMinute(undefined);
    }
  }, [isRescheduleMinuteDisabled, rescheduleMinute]);
  const formatDisplayDateTime = (isoString?: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  };

  const openRescheduleDialog = (booking: Booking) => {
    setRescheduleBooking(booking);
    setRescheduleReason('');
    const slot = splitISTDateTime(new Date(booking.scheduledTime));
    setRescheduleDate(slot.date);
    setRescheduleHour(slot.hour);
    setRescheduleMeridiem(slot.meridiem);
    const minuteMatch = MINUTE_SEGMENTS.find((segment) => segment === slot.minute);
    setRescheduleMinute(minuteMatch ?? undefined);
    setRescheduleBusyWindows([]);
    setRescheduleDatePickerOpen(false);
    setRescheduleDialogOpen(true);

    const providerId = booking.provider?._id;
    if (!providerId) {
      return;
    }

    api.get(`/api/bookings/provider/${providerId}/busy-windows`).then((response) => {
      const windows = Array.isArray(response.data?.data) ? response.data.data : [];
      setRescheduleBusyWindows(windows);
    }).catch(() => {
      setRescheduleBusyWindows([]);
    });
  };

  const handleRescheduleHourChange = (value: string) => {
    setRescheduleHour(value);
    setRescheduleMeridiem((prev) => prev ?? 'AM');
  };

  const handleRescheduleSubmit = async () => {
    if (!rescheduleBooking) {
      toast({
        title: 'Pick a new time',
        description: 'Please choose a new date and time before submitting',
        variant: 'destructive',
      });
      return;
    }

    if (!rescheduleDate || !rescheduleHour || rescheduleMinute === undefined || !rescheduleMeridiem) {
      toast({
        title: 'Invalid time',
        description: 'Please select a date, hour, and minutes in the slot picker',
        variant: 'destructive',
      });
      return;
    }

    const hour24 = rescheduleHour24;
    if (hour24 === null) {
      toast({
        title: 'Invalid time',
        description: 'Pick a valid hour and meridiem',
        variant: 'destructive',
      });
      return;
    }

    if (isRescheduleMinuteDisabled(rescheduleMinute)) {
      toast({
        title: 'Slot unavailable',
        description: 'Please choose a different 15 minute slot',
        variant: 'destructive',
      });
      return;
    }

    const selected = createISTDateTime(rescheduleDate, hour24, rescheduleMinute);

    setRescheduleSubmitting(true);
    try {
      await api.post(`/api/bookings/${rescheduleBooking._id}/reschedule`, {
        scheduledTime: selected.toISOString(),
        reason: rescheduleReason.trim() || undefined,
      });
      setRescheduleDialogOpen(false);
      setRescheduleBooking(null);
      setRescheduleDate(undefined);
      setRescheduleHour(undefined);
      setRescheduleMinute(undefined);
      setRescheduleMeridiem(undefined);
      setRescheduleBusyWindows([]);
      setRescheduleReason('');
      toast({
        title: 'Request sent',
        description: 'Your reschedule choice has been recorded. We will keep you updated.',
      });
      fetchBookings();
    } catch (error: any) {
      const message = error?.response?.data?.message || 'Failed to reschedule booking';
      toast({
        title: 'Reschedule failed',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const respondToReschedule = async (bookingId: string, action: 'accept' | 'decline' | 'cancel') => {
    setRescheduleActionLoading(`${bookingId}:${action}`);
    try {
      await api.post(`/api/bookings/${bookingId}/reschedule/respond`, { action });
      fetchBookings();
      toast({
        title: 'Reschedule updated',
        description: action === 'accept' ? 'Reschedule confirmed' : action === 'decline' ? 'Request declined' : 'Request withdrawn',
      });
    } catch (error: any) {
      const message = error?.response?.data?.message || 'Failed to update reschedule request';
      toast({
        title: 'Action failed',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setRescheduleActionLoading(null);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: any; className: string }> = {
      pending: { variant: 'secondary', className: 'bg-yellow-100 text-yellow-800' },
      confirmed: { variant: 'secondary', className: 'bg-blue-100 text-blue-800' },
      working: { variant: 'secondary', className: 'bg-purple-100 text-purple-800' },
      completed: { variant: 'secondary', className: 'bg-green-100 text-green-800' },
      declined: { variant: 'destructive', className: '' },
      cancelled: { variant: 'destructive', className: '' }
    };

    const config = variants[status] || variants.pending;
    return (
      <Badge variant={config.variant} className={config.className}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const openCancelDialog = (bookingId: string) => {
    setBookingToCancel(bookingId);
    setCancelReason('');
    setCancelDialogOpen(true);
  };

  const handleCancelBooking = async () => {
    if (!bookingToCancel || !cancelReason) {
      toast({
        title: 'Reason Required',
        description: 'Please select a cancellation reason',
        variant: 'destructive'
      });
      return;
    }

    try {
      await api.patch(`/api/bookings/${bookingToCancel}/status`, { 
        status: 'cancelled',
        cancellationReason: cancelReason,
        cancelledBy: 'user'
      });
      
      fetchBookings();
      setCancelDialogOpen(false);
      setBookingToCancel(null);
      toast({
        title: 'Booking Cancelled',
        description: 'Your booking has been cancelled successfully',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to cancel booking',
        variant: 'destructive'
      });
    }
  };

  const openReviewDialog = (booking: Booking) => {
    setSelectedBooking(booking);
    setRating(booking.rating || 0);
    setReviewText(booking.review || '');
    setReviewDialogOpen(true);
  };

  const submitReview = async () => {
    if (!selectedBooking || rating === 0) {
      toast({
        title: 'Rating Required',
        description: 'Please select a rating',
        variant: 'destructive'
      });
      return;
    }

    setSubmittingReview(true);
    try {
      await api.post(`/api/bookings/${selectedBooking._id}/review`, {
        rating,
        review: reviewText,
      });

      fetchBookings();
      setReviewDialogOpen(false);
      setSelectedBooking(null);
      setRating(0);
      setReviewText('');
      
      toast({
        title: 'Review Submitted',
        description: 'Thank you for your feedback!',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to submit review',
        variant: 'destructive'
      });
    } finally {
      setSubmittingReview(false);
    }
  };


  const sortedBookings = useMemo(() => {
    const copy = [...bookings];
    copy.sort((a, b) => {
      const priorityDiff = (STATUS_PRIORITY[a.status] ?? 99) - (STATUS_PRIORITY[b.status] ?? 99);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      // For completed bookings, show most recently completed first within the section
      if (a.status === 'completed' && b.status === 'completed') {
        const aCompleted = a.completedAt || a.updatedAt || a.scheduledTime;
        const bCompleted = b.completedAt || b.updatedAt || b.scheduledTime;
        return new Date(bCompleted).getTime() - new Date(aCompleted).getTime();
      }

      // For other statuses, order by upcoming schedule (earlier dates first)
      const aTime = new Date(a.scheduledTime).getTime();
      const bTime = new Date(b.scheduledTime).getTime();
      return aTime - bTime;
    });
    return copy;
  }, [bookings]);

  const filteredBookings = sortedBookings.filter(booking => {
    if (activeTab === 'all') return true;
    if (activeTab === 'upcoming') return ['pending', 'confirmed', 'working'].includes(booking.status);
    if (activeTab === 'completed') return booking.status === 'completed';
    if (activeTab === 'cancelled') return ['cancelled', 'declined'].includes(booking.status);
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">My Bookings</h1>
          <p className="text-gray-600 mt-2">Track and manage your service bookings</p>
        </div>
        <Button onClick={() => window.location.href = '/user/browse'}>
          New Booking
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
          <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          {loading ? (
            <div className="text-center py-12">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
              <p className="mt-4 text-gray-600">Loading bookings...</p>
            </div>
          ) : filteredBookings.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <AlertCircle className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600">No bookings found</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((booking) => {
                const providerDetails = booking.provider;
                const providerId = providerDetails?._id;
                const providerDisplayName = providerDetails?.shopName || providerDetails?.name || 'Provider';
                const providerPersonalName = providerDetails?.name && providerDetails?.name !== providerDisplayName
                  ? providerDetails.name
                  : null;
                const providerCategoryDisplay = providerDetails?.category || booking.serviceType;

                return (
                  <Card key={booking._id}>
                    <CardContent className="pt-6 space-y-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="space-y-1">
                          <h3 className="font-semibold text-lg text-gray-900">{providerDisplayName}</h3>
                          {providerPersonalName && (
                            <p className="text-sm text-muted-foreground">{providerPersonalName}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {getStatusBadge(booking.status)}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => providerId && navigate(`/user/provider/${providerId}`)}
                            disabled={!providerId}
                          >
                            Show Profile
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <div>
                          <h3 className="font-semibold text-lg">{booking.serviceType}</h3>
                          <p className="text-sm text-gray-600">
                            Booked on {format(new Date(booking.createdAt), 'PPP')}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                            <div className="flex items-center gap-2 text-gray-600">
                              <CalendarIcon className="h-4 w-4" />
                              <span>{format(new Date(booking.scheduledTime), 'PPP')}</span>
                            </div>
                            <div className="flex items-center gap-2 text-gray-600">
                              <Clock className="h-4 w-4" />
                              <span>{format(new Date(booking.scheduledTime), 'p')}</span>
                            </div>
                            <div className="flex items-center gap-2 text-gray-600">
                              <MapPin className="h-4 w-4" />
                              <span className="truncate">{booking.address}</span>
                            </div>
                            <div className="flex items-center gap-2 text-gray-600">
                              <FileText className="h-4 w-4" />
                              <span>₹{booking.finalPrice || booking.estimatedPrice}</span>
                            </div>
                        </div>

                        {booking.notes && (
                          <div className="text-sm text-gray-600 bg-gray-50 p-3 rounded">
                            <strong>Notes:</strong> {booking.notes}
                          </div>
                        )}

                        {booking.reschedule?.status === 'pending' && booking.reschedule.requestedBy === 'provider' && (
                          <div className="bg-blue-50 border border-blue-200 p-4 rounded space-y-3">
                            <p className="text-sm text-blue-900 font-medium">Provider requested a new time.</p>
                            <div className="text-sm text-blue-900">
                              <p>Proposed time: {formatDisplayDateTime(booking.reschedule.proposedTime)}</p>
                              {booking.reschedule.reason && (
                                <p className="mt-1">Reason: {booking.reschedule.reason}</p>
                              )}
                              {booking.reschedule.referral && (() => {
                                const referral = booking.reschedule?.referral;
                                const referralName = referral?.provider?.name || referral?.providerName || 'Suggested provider';
                                const referralShop = referral?.provider?.shopName || referral?.providerShopName;
                                const referralCategory = referral?.provider?.category || referral?.providerCategory;
                                const referralRating = referral?.provider?.rating ?? referral?.providerRating;
                                const referralId = referral?.provider?._id;

                                return (
                                  <div className="mt-3 space-y-1 rounded-md border border-blue-200 bg-white px-3 py-3 text-sm text-blue-900">
                                    <div className="flex items-center justify-between gap-2">
                                      <p className="font-semibold text-blue-900">Recommended provider</p>
                                      {referral?.isPinned && <Badge variant="secondary">Pinned</Badge>}
                                    </div>
                                    <p>{referralName}</p>
                                    {referralShop && <p className="text-xs">Business: {referralShop}</p>}
                                    {referralCategory && <p className="text-xs">Category: {referralCategory}</p>}
                                    {typeof referralRating === 'number' && Number.isFinite(referralRating) && (
                                      <p className="text-xs">Rating: {referralRating.toFixed(1)} / 5</p>
                                    )}
                                    {typeof referral?.commissionPercent === 'number' && (
                                      <p className="text-xs">Commission agreed: {referral.commissionPercent}%</p>
                                    )}
                                    {referralId && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="mt-2"
                                        onClick={() => navigate(`/user/provider/${referralId}`)}
                                      >
                                        View Provider Profile
                                      </Button>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                onClick={() => respondToReschedule(booking._id, 'accept')}
                                disabled={rescheduleActionLoading !== null}
                              >
                                {rescheduleActionLoading === `${booking._id}:accept` ? 'Accepting...' : 'Accept'}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => respondToReschedule(booking._id, 'decline')}
                                disabled={rescheduleActionLoading !== null}
                              >
                                {rescheduleActionLoading === `${booking._id}:decline` ? 'Declining...' : 'Decline'}
                              </Button>
                            </div>
                          </div>
                        )}

                        {booking.reschedule?.status === 'pending' && booking.reschedule.requestedBy === 'user' && (
                          <div className="bg-yellow-50 border border-yellow-200 p-4 rounded space-y-2">
                            <p className="text-sm text-yellow-900 font-medium">Waiting for provider confirmation.</p>
                            <p className="text-sm text-yellow-900">Proposed time: {formatDisplayDateTime(booking.reschedule.proposedTime)}</p>
                            <div className="flex gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => respondToReschedule(booking._id, 'cancel')}
                                disabled={rescheduleActionLoading !== null}
                              >
                                {rescheduleActionLoading === `${booking._id}:cancel` ? 'Cancelling...' : 'Cancel Request'}
                              </Button>
                            </div>
                          </div>
                        )}

                        {booking.status === 'completed' && booking.rating && (
                          <div className="flex items-center gap-2 bg-yellow-50 p-3 rounded">
                            <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                            <span className="text-sm font-medium">
                              You rated this service {booking.rating}/5
                            </span>
                          </div>
                        )}

                        {booking.status === 'completed' && booking.workDetails && (
                          <div className="bg-blue-50 p-4 rounded-lg space-y-3">
                            <h4 className="font-semibold text-sm">Work Details</h4>
                            <p className="text-sm text-gray-700">{booking.workDetails.description}</p>

                            {booking.workDetails.itemsUsed?.length > 0 && (
                              <div>
                                <p className="text-xs font-medium text-gray-600 mb-2">Items Used:</p>
                                <div className="space-y-1">
                                  {booking.workDetails.itemsUsed.map((item, index) => (
                                    <div key={index} className="flex justify-between text-sm">
                                      <span className="text-gray-700">{item.name}</span>
                                      <span className="font-medium">₹{item.cost}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {booking.workDetails.laborCost > 0 && (
                              <div className="flex justify-between text-sm border-t pt-2">
                                <span className="text-gray-700">Labor Cost:</span>
                                <span className="font-medium">₹{booking.workDetails.laborCost}</span>
                              </div>
                            )}

                            <div className="flex justify-between text-sm font-semibold border-t pt-2">
                              <span>Total Cost:</span>
                              <span>₹{booking.workDetails.totalCost}</span>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                          {['pending', 'confirmed'].includes(booking.status) && (
                            <Button
                              size="sm"
                              onClick={() => openRescheduleDialog(booking)}
                              disabled={booking.reschedule?.status === 'pending'}
                            >
                              {booking.reschedule?.status === 'pending' ? 'Reschedule Pending' : 'Reschedule'}
                            </Button>
                          )}

                          {booking.status === 'pending' && (
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => openCancelDialog(booking._id)}
                            >
                              Cancel Booking
                            </Button>
                          )}

                          {booking.status === 'completed' && (
                            <Button
                              size="sm"
                              variant="default"
                              onClick={() => openReviewDialog(booking)}
                            >
                              <Star className="h-4 w-4 mr-1" />
                              {booking.rating ? 'Update Review' : 'Rate Service'}
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Reschedule Dialog */}
      <Dialog open={rescheduleDialogOpen} onOpenChange={(open) => {
        setRescheduleDialogOpen(open);
        if (!open) {
          setRescheduleBooking(null);
          setRescheduleDate(undefined);
          setRescheduleHour(undefined);
          setRescheduleMinute(undefined);
          setRescheduleMeridiem(undefined);
          setRescheduleBusyWindows([]);
          setRescheduleReason('');
          setRescheduleDatePickerOpen(false);
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reschedule Booking</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Pick a new date and time. Times are in 15 minute intervals.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>New date *</Label>
                <Popover
                  open={rescheduleDatePickerOpen}
                  onOpenChange={setRescheduleDatePickerOpen}
                >
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      {rescheduleDate ? format(rescheduleDate, 'PPP') : 'Select date'}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={rescheduleDate}
                      onSelect={(date) => {
                        setRescheduleDate(date);
                        if (date) {
                          setRescheduleDatePickerOpen(false);
                        }
                      }}
                      disabled={(date) => isDateBeforeTodayIST(date)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="space-y-1">
                <Label>Hour *</Label>
                <Select value={rescheduleHour} onValueChange={handleRescheduleHourChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Hour" />
                  </SelectTrigger>
                  <SelectContent>
                    {HOURS.map((hour) => (
                      <SelectItem key={hour} value={hour}>
                        {hour}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Minutes *</Label>
                <Select
                  value={rescheduleMinute !== undefined ? rescheduleMinute.toString() : undefined}
                  onValueChange={(value) => setRescheduleMinute(Number(value))}
                  disabled={!rescheduleHour || !rescheduleMeridiem}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Minutes" />
                  </SelectTrigger>
                  <SelectContent>
                    {rescheduleMinuteStates.map(({ segment, disabled }) => (
                      <SelectItem key={segment} value={segment.toString()} disabled={disabled}>
                        {segment.toString().padStart(2, '0')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>AM / PM *</Label>
                <Select
                  value={rescheduleMeridiem}
                  onValueChange={(value) => setRescheduleMeridiem(value as 'AM' | 'PM')}
                  disabled={!rescheduleHour}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="AM / PM" />
                  </SelectTrigger>
                  <SelectContent>
                    {MERIDIEMS.map((period) => (
                      <SelectItem key={period} value={period}>
                        {period}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {rescheduleHour24 !== null && rescheduleNextFreeMessage && (
              <p className="text-xs text-muted-foreground">{rescheduleNextFreeMessage}</p>
            )}

            {rescheduleHour24 !== null && rescheduleAllMinutesDisabled && (
              <p className="text-xs text-destructive">
                No availability remaining in this hour. Please choose a different time.
              </p>
            )}

            <div className="space-y-2">
              <Label htmlFor="rescheduleReason">Notes for provider</Label>
              <Textarea
                id="rescheduleReason"
                placeholder="Optional: let the provider know why you need a new time"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setRescheduleDialogOpen(false);
                setRescheduleBooking(null);
                setRescheduleDate(undefined);
                setRescheduleHour(undefined);
                setRescheduleMinute(undefined);
                setRescheduleMeridiem(undefined);
                setRescheduleBusyWindows([]);
              }}
            >
              Close
            </Button>
            <Button onClick={handleRescheduleSubmit} disabled={rescheduleSubmitting}>
              {rescheduleSubmitting ? 'Submitting...' : 'Submit Request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancellation Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Booking</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Please tell us why you're cancelling this booking:</p>
            <div className="space-y-2">
              <Label>Cancellation Reason *</Label>
              <select 
                className="w-full p-2 border rounded-md"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              >
                <option value="">Select a reason</option>
                <option value="Provider not responding">Provider not responding</option>
                <option value="Provider cancelled">Provider cancelled</option>
                <option value="Provider quality concerns">Provider quality concerns</option>
                <option value="Found another provider">Found another provider</option>
                <option value="Changed my mind">Changed my mind</option>
                <option value="Schedule conflict">Schedule conflict</option>
                <option value="Price too high">Price too high</option>
                <option value="Emergency/Personal reasons">Emergency/Personal reasons</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)}>
              Keep Booking
            </Button>
            <Button variant="destructive" onClick={handleCancelBooking}>
              Confirm Cancellation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rate Your Experience</DialogTitle>
          </DialogHeader>
          {selectedBooking && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarFallback>
                    {(selectedBooking.provider?.name || '?').charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold">{selectedBooking.provider?.name || 'Provider'}</p>
                  <p className="text-sm text-gray-600">{selectedBooking.serviceType}</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Rating *</Label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="transition-transform hover:scale-110"
                    >
                      <Star
                        className={`h-8 w-8 ${
                          star <= rating
                            ? 'fill-yellow-400 text-yellow-400'
                            : 'text-gray-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="review">Review (Optional)</Label>
                <Textarea
                  id="review"
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share your experience..."
                  rows={4}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitReview} disabled={submittingReview}>
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserBookings;
