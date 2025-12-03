import { useState, useEffect, useCallback, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Calendar as CalendarIcon, MapPin, DollarSign, ArrowLeft, Phone, Mail, Star, History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import {
  HOURS,
  MINUTE_SEGMENTS,
  MERIDIEMS,
  createISTDateTime,
  floorToISTDay,
  roundToNextQuarterIST,
  isDateBeforeTodayIST,
  formatISTTime,
} from '@/lib/timeSlots';

type AddressLabel = string;

interface UserAddress {
  _id?: string;
  label: AddressLabel;
  street: string;
  city: string;
  state: string;
  pincode: string;
  isPrimary?: boolean;
}

interface NewAddressFormState {
  label: AddressLabel;
  street: string;
  city: string;
  state: string;
  pincode: string;
  makePrimary: boolean;
}

interface ProviderDetails {
  _id: string;
  name?: string;
  shopName?: string;
  phone?: string;
  email?: string;
  address?: string;
  category?: string;
  rating?: number;
  completedJobs?: number;
  estimatedPrice?: number | string;
}


const NewBooking = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const initialProvider = (location.state?.provider ?? null) as ProviderDetails | null;
  const [provider, setProvider] = useState<ProviderDetails | null>(initialProvider);
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const providerIdFromQuery = searchParams.get('providerId') || undefined;
  const providerId = (provider?._id ?? providerIdFromQuery ?? undefined) as string | undefined;
  const [providerLoading, setProviderLoading] = useState<boolean>(false);

  const [date, setDate] = useState<Date>();
  const [selectedHour, setSelectedHour] = useState<string | undefined>(undefined);
  const [selectedMinute, setSelectedMinute] = useState<number | undefined>(undefined);
  const [selectedMeridiem, setSelectedMeridiem] = useState<'AM' | 'PM' | undefined>(undefined);
  const [address, setAddress] = useState('');
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string | undefined>(undefined);
  const [addressLoading, setAddressLoading] = useState<boolean>(true);
  const [savingNewAddress, setSavingNewAddress] = useState(false);
  const [newAddressDetails, setNewAddressDetails] = useState<NewAddressFormState>({
    label: 'Home',
    street: '',
    city: '',
    state: '',
    pincode: '',
    makePrimary: false,
  });
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [busyWindows, setBusyWindows] = useState<Array<{ start: string; end: string }>>([]);
  const [providerHistory, setProviderHistory] = useState<{ completedCount: number; lastCompleted?: Date } | null>(null);

  const formatAddress = useCallback((addr: UserAddress) => {
    const segments = [addr.street, addr.city, addr.state, addr.pincode].filter(Boolean);
    const base = segments.join(', ');
    return addr.label ? `${addr.label}: ${base}` : base;
  }, []);

  const getAddressKey = useCallback((addr: UserAddress) => {
    return addr._id ?? `${addr.label}-${addr.street}-${addr.pincode}`;
  }, []);

  const handleAddressSelect = useCallback((value: string) => {
    if (value === 'new') {
      setSelectedAddressId('new');
      setAddress('');
      setNewAddressDetails((prev) => ({
        ...prev,
        makePrimary: addresses.length === 0,
      }));
      return;
    }

    setSelectedAddressId(value);
    const selected = addresses.find((addr) => getAddressKey(addr) === value);
    if (selected) {
      setAddress(formatAddress(selected));
    }
  }, [addresses, formatAddress, getAddressKey]);


  const busyIntervals = useMemo(
    () => busyWindows
      .map((window) => {
        const start = new Date(window.start).getTime();
        const end = new Date(window.end).getTime();
        if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
          return null;
        }
        return { start, end };
      })
      .filter((range): range is { start: number; end: number } => range !== null),
    [busyWindows]
  );

  const selectedHour24 = useMemo(() => {
    if (!selectedHour || !selectedMeridiem) return null;
    let hour = Number(selectedHour);
    if (Number.isNaN(hour)) return null;
    if (hour === 12) hour = 0;
    if (selectedMeridiem === 'PM') hour += 12;
    return hour;
  }, [selectedHour, selectedMeridiem]);

  const isMinuteDisabled = useCallback((minute: number) => {
    if (!date || selectedHour24 === null || !selectedMeridiem) return true;
    const slotDateTime = createISTDateTime(date, selectedHour24, minute);
    const slotMs = slotDateTime.getTime();
    if (slotDateTime <= new Date()) return true;
    return busyIntervals.some((range) => slotMs >= range.start && slotMs < range.end);
  }, [busyIntervals, date, selectedHour24, selectedMeridiem]);

  const minuteStates = useMemo(() => MINUTE_SEGMENTS.map((segment) => ({
    segment,
    disabled: isMinuteDisabled(segment),
  })), [isMinuteDisabled]);

  const allMinutesDisabled = useMemo(() => {
    if (selectedHour24 === null) return false;
    return minuteStates.every((state) => state.disabled);
  }, [minuteStates, selectedHour24]);

  const nextFreeMessage = useMemo(() => {
    if (!date || selectedHour24 === null) return null;

    const hourStartDate = createISTDateTime(date, selectedHour24, 0);
    const hourEndBoundary = createISTDateTime(date, selectedHour24, 59).getTime() + 60_000;

    const nowMs = Date.now();
    if (hourEndBoundary <= nowMs) {
      return 'This hour has already passed.';
    }

    const relevant = busyIntervals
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
  }, [busyIntervals, date, selectedHour24]);

  useEffect(() => {
    if (provider) {
      return;
    }

    if (providerIdFromQuery) {
      let ignore = false;
      setProviderLoading(true);

      const loadProvider = async () => {
        try {
          const response = await api.get(`/api/users/providers/${providerIdFromQuery}`);
          if (ignore) {
            return;
          }
          const payload = response.data?.data || response.data;
          if (payload) {
            setProvider(payload as ProviderDetails);
            return;
          }
          throw new Error('Provider not found');
        } catch (error: any) {
          if (ignore) {
            return;
          }
          toast({
            title: 'Provider unavailable',
            description: error?.response?.data?.message || 'Selected provider could not be found.',
            variant: 'destructive',
          });
          navigate('/user/browse');
        } finally {
          if (!ignore) {
            setProviderLoading(false);
          }
        }
      };

      loadProvider();

      return () => {
        ignore = true;
      };
    }

    navigate('/user/browse');
  }, [provider, providerIdFromQuery, navigate, toast]);

  useEffect(() => {
    let ignore = false;

    const loadAddresses = async () => {
      setAddressLoading(true);
      try {
        const response = await api.get('/api/profile');
        if (ignore) return;

        const payload = response.data?.data || response.data;
        const profile = payload?.user || payload || {};
        const savedAddresses: UserAddress[] = Array.isArray(profile?.addresses) ? profile.addresses : [];
        setAddresses(savedAddresses);

        if (savedAddresses.length > 0) {
          const primary = savedAddresses.find((addr) => addr.isPrimary);
          const fallback = primary ?? savedAddresses[0];
          const key = getAddressKey(fallback);
          setSelectedAddressId(key);
          setAddress(formatAddress(fallback));
        } else {
          setSelectedAddressId('new');
          setAddress('');
          setNewAddressDetails((prev) => ({
            ...prev,
            makePrimary: true,
          }));
        }
      } catch (error) {
        if (!ignore) {
          console.error('Failed to load user addresses', error);
          setAddresses([]);
          setSelectedAddressId('new');
          setAddress('');
        }
      } finally {
        if (!ignore) {
          setAddressLoading(false);
        }
      }
    };

    loadAddresses();

    return () => {
      ignore = true;
    };
  }, [formatAddress, getAddressKey]);

  useEffect(() => {
    if (!selectedAddressId || selectedAddressId === 'new') {
      return;
    }

    const selected = addresses.find((addr) => getAddressKey(addr) === selectedAddressId);
    if (selected) {
      setAddress(formatAddress(selected));
    }
  }, [addresses, selectedAddressId, formatAddress, getAddressKey]);

  useEffect(() => {
    if (!providerId) return;

    let ignore = false;

    const fetchBusyWindows = async () => {
      try {
        const response = await api.get(`/api/bookings/provider/${providerId}/busy-windows`);
        if (!ignore) {
          const windows = Array.isArray(response.data?.data) ? response.data.data : [];
          setBusyWindows(windows);
        }
      } catch (error) {
        if (!ignore) {
          console.warn('Failed to load provider busy windows', error);
          setBusyWindows([]);
        }
      }
    };

    fetchBusyWindows();

    return () => {
      ignore = true;
    };
  }, [providerId]);

  useEffect(() => {
    if (!providerId) return;

    let ignore = false;

    const loadHistory = async () => {
      try {
        const response = await api.get('/api/bookings');
        if (ignore) {
          return;
        }
        const payload = response.data?.data || response.data;
        const bookings = Array.isArray(payload) ? payload : [];
        const completed = bookings.filter((booking: any) => booking.provider?._id === providerId && booking.status === 'completed');
        if (completed.length === 0) {
          setProviderHistory({ completedCount: 0 });
          return;
        }

        const lastCompleted = completed
          .map((booking: any) => booking.completedAt || booking.updatedAt || booking.scheduledTime)
          .filter(Boolean)
          .map((value: string) => new Date(value))
          .filter((date) => !Number.isNaN(date.getTime()))
          .sort((a, b) => b.getTime() - a.getTime())[0];

        setProviderHistory({
          completedCount: completed.length,
          lastCompleted,
        });
      } catch (error) {
        if (!ignore) {
          setProviderHistory(null);
        }
      }
    };

    loadHistory();

    return () => {
      ignore = true;
    };
  }, [providerId]);

  useEffect(() => {
    if (!date) {
      setSelectedHour(undefined);
      setSelectedMinute(undefined);
      setSelectedMeridiem(undefined);
    }
  }, [date]);

  useEffect(() => {
    if (!selectedHour) {
      setSelectedMeridiem(undefined);
      setSelectedMinute(undefined);
      return;
    }
    setSelectedMinute(undefined);
    setSelectedMeridiem((prev) => prev ?? 'AM');
  }, [selectedHour]);

  useEffect(() => {
    if (!selectedMeridiem) {
      setSelectedMinute(undefined);
      return;
    }
    setSelectedMinute(undefined);
  }, [selectedMeridiem]);

  useEffect(() => {
    if (selectedMinute === undefined) return;
    if (isMinuteDisabled(selectedMinute)) {
      setSelectedMinute(undefined);
    }
  }, [isMinuteDisabled, selectedMinute]);

  const handleSaveNewAddress = async () => {
    const { label, street, city, state, pincode, makePrimary } = newAddressDetails;

    if (!label.trim()) {
      toast({
        title: 'Label required',
        description: 'Please provide a name for this address so you can spot it easily later.',
        variant: 'destructive',
      });
      return;
    }

    if (!street.trim() || !city.trim() || !state.trim() || !pincode.trim()) {
      toast({
        title: 'Address incomplete',
        description: 'Please fill out street, city, state, and pincode to save the address.',
        variant: 'destructive',
      });
      return;
    }

    setSavingNewAddress(true);
    const existingKeys = new Set(addresses.map((addr) => getAddressKey(addr)));

    try {
      const payload = {
        label: label.trim(),
        street: street.trim(),
        city: city.trim(),
        state: state.trim(),
        pincode: pincode.trim(),
        isPrimary: makePrimary || addresses.length === 0,
      };

      const response = await api.post('/api/profile/addresses', payload);
      const updated: UserAddress[] = response.data?.data || response.data || [];
      setAddresses(updated);

      const added = updated.find((addr) => !existingKeys.has(getAddressKey(addr)));
      const chosen = added ?? (updated.length > 0 ? updated[updated.length - 1] : undefined);

      if (chosen) {
        const key = getAddressKey(chosen);
        setSelectedAddressId(key);
        setAddress(formatAddress(chosen));
      } else {
        setSelectedAddressId(undefined);
        setAddress('');
      }

      setNewAddressDetails({
        label: 'Home',
        street: '',
        city: '',
        state: '',
        pincode: '',
        makePrimary: false,
      });

      toast({
        title: 'Address saved',
        description: 'We added the new address to your profile.',
      });
    } catch (error: any) {
      toast({
        title: 'Save failed',
        description: error?.response?.data?.message || 'Could not save the address. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSavingNewAddress(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!date || !selectedHour || selectedMinute === undefined || !selectedMeridiem) {
      toast({
        title: 'Missing Information',
        description: 'Please select a date, hour, minutes, and AM/PM.',
        variant: 'destructive'
      });
      return;
    }

    if (!address) {
      toast({
        title: 'Address Required',
        description: 'Please provide your service address',
        variant: 'destructive'
      });
      return;
    }

    if (!selectedAddressId || selectedAddressId === 'new') {
      toast({
        title: 'Save your address',
        description: 'Please save the new address before confirming the booking.',
        variant: 'destructive',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (selectedHour24 === null) {
        throw new Error('Invalid hour selected');
      }

      const scheduledDateTime = createISTDateTime(date, selectedHour24, selectedMinute);

      if (scheduledDateTime <= new Date()) {
        toast({
          title: 'Invalid Time',
          description: 'Please choose a future time slot based on India Standard Time.',
          variant: 'destructive',
        });
        setSubmitting(false);
        return;
      }

      const bookingData = {
        providerId: provider._id,
        serviceType: provider.category,
        scheduledTime: scheduledDateTime.toISOString(),
        address,
        notes,
        estimatedPrice: provider.estimatedPrice ? parseInt(provider.estimatedPrice) : 0
      };

      await api.post('/api/bookings', bookingData);

      toast({
        title: 'Booking Created!',
        description: 'Your booking request has been sent to the provider.',
      });

      navigate('/user/bookings');
    } catch (error: any) {
      toast({
        title: 'Booking Failed',
        description: error.response?.data?.message || 'Something went wrong',
        variant: 'destructive'
      });

      if (providerId && error.response?.status === 409) {
        try {
          const response = await api.get(`/api/bookings/provider/${providerId}/busy-windows`);
          const windows = Array.isArray(response.data?.data) ? response.data.data : [];
          setBusyWindows(windows);
        } catch (refreshError) {
          console.warn('Busy windows refresh failed after conflict', refreshError);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDateSelect = useCallback((day?: Date) => {
    if (!day) return;
    setDate(day);
    setSelectedHour(undefined);
    setSelectedMinute(undefined);
    setSelectedMeridiem(undefined);
    setCalendarOpen(false);
  }, []);

  if (!provider) {
    if (providerLoading) {
      return (
        <div className="flex h-full items-center justify-center py-12">
          <div className="text-sm text-muted-foreground">Loading provider details...</div>
        </div>
      );
    }
    return null;
  }

  const providerDisplayName = (provider.shopName || provider.name || 'Provider') as string;
  const providerPersonalName = typeof provider.name === 'string' && provider.name.trim().length > 0
    ? provider.name
    : null;
  const providerInitial = providerDisplayName.charAt(0).toUpperCase();
  const providerAddress = typeof provider.address === 'string' && provider.address.trim().length > 0
    ? provider.address
    : 'Address not shared';
  const providerPhone = typeof provider.phone === 'string' && provider.phone.trim().length > 0
    ? provider.phone
    : null;
  const providerEmail = typeof provider.email === 'string' && provider.email.trim().length > 0
    ? provider.email
    : null;
  const ratingValue = typeof provider.rating === 'number' ? provider.rating : null;
  const hasRating = typeof ratingValue === 'number' && ratingValue > 0;
  const ratingText = hasRating && typeof ratingValue === 'number'
    ? `${ratingValue.toFixed(1)} / 5`
    : 'Not rated yet';
  const completedJobs = typeof provider.completedJobs === 'number' ? provider.completedJobs : null;
  const completedJobsText = completedJobs !== null && completedJobs > 0
    ? `${completedJobs} jobs completed`
    : 'No jobs completed yet';
  const estimatedPriceDisplay = typeof provider.estimatedPrice === 'number'
    ? provider.estimatedPrice.toString()
    : (typeof provider.estimatedPrice === 'string' && provider.estimatedPrice.trim().length > 0
      ? provider.estimatedPrice.trim()
      : null);
  const historyCompletedCount = providerHistory?.completedCount ?? 0;
  const isReturningCustomer = historyCompletedCount > 0;
  const relationshipLabel = isReturningCustomer
    ? `Returning · ${historyCompletedCount} past service${historyCompletedCount === 1 ? '' : 's'}`
    : 'First time booking with this provider';
  const lastServiceDisplay = providerHistory?.lastCompleted
    ? format(providerHistory.lastCompleted, 'PPP')
    : null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Button variant="ghost" onClick={() => navigate(-1)}>
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back
      </Button>

      <div>
        <h1 className="text-3xl font-bold text-gray-900">New Booking</h1>
        <p className="text-gray-600 mt-2">Schedule your service appointment</p>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Provider Info */}
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">Provider Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar className="h-14 w-14">
                <AvatarFallback className="text-lg">
                  {providerInitial}
                </AvatarFallback>
              </Avatar>
              <div className="space-y-1">
                <h3 className="font-semibold">{providerDisplayName}</h3>
                {providerPersonalName && providerPersonalName !== providerDisplayName && (
                  <p className="text-xs text-muted-foreground">{providerPersonalName}</p>
                )}
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Star className={`h-4 w-4 ${hasRating ? 'text-yellow-500 fill-yellow-500' : 'text-gray-400'}`} />
                  <span>{ratingText}</span>
                  <span className="text-gray-400">|</span>
                  <span>{completedJobsText}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge variant={isReturningCustomer ? 'secondary' : 'outline'} className="text-xs">
                {relationshipLabel}
              </Badge>
            </div>

            <div className="space-y-2 text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4" />
                {providerPhone ? (
                  <a href={`tel:${providerPhone}`} className="text-primary hover:underline">
                    {providerPhone}
                  </a>
                ) : (
                  <span>Phone not shared</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                {providerEmail ? (
                  <a href={`mailto:${providerEmail}`} className="text-primary hover:underline break-all">
                    {providerEmail}
                  </a>
                ) : (
                  <span>Email not shared</span>
                )}
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 mt-0.5" />
                <span className="break-words">{providerAddress}</span>
              </div>
              {estimatedPriceDisplay && (
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  <span>₹{estimatedPriceDisplay} / visit</span>
                </div>
              )}
              {lastServiceDisplay && (
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <History className="h-4 w-4" />
                  <span>Last service on {lastServiceDisplay}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Booking Form */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-lg">Booking Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Date Picker */}
              <div className="space-y-2">
                <Label>Select Date</Label>
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {date ? format(date, 'PPP') : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar
                      mode="single"
                      selected={date}
                      onSelect={handleDateSelect}
                      disabled={(day) => isDateBeforeTodayIST(day)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              {/* Time Selection */}
              <div className="space-y-3">
                <Label>Select Time</Label>
                {!date ? (
                  <p className="text-xs text-muted-foreground">
                    Choose a booking date first to unlock the time selector.
                  </p>
                ) : (
                  <>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Hour</p>
                        <Select value={selectedHour} onValueChange={(value) => setSelectedHour(value)}>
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

                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Minutes</p>
                        <Select
                          value={selectedMinute !== undefined ? selectedMinute.toString() : undefined}
                          onValueChange={(value) => setSelectedMinute(Number(value))}
                          disabled={!selectedHour || !selectedMeridiem}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Minutes" />
                          </SelectTrigger>
                          <SelectContent>
                            {minuteStates.map(({ segment, disabled }) => (
                              <SelectItem key={segment} value={segment.toString()} disabled={disabled}>
                                {segment.toString().padStart(2, '0')}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">AM / PM</p>
                        <Select
                          value={selectedMeridiem}
                          onValueChange={(value) => setSelectedMeridiem(value as 'AM' | 'PM')}
                          disabled={!selectedHour}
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

                    {selectedHour24 !== null && nextFreeMessage && (
                      <p className="text-xs text-muted-foreground">{nextFreeMessage}</p>
                    )}

                    {selectedHour24 !== null && allMinutesDisabled && (
                      <p className="text-xs text-destructive">
                        No availability remaining in this hour. Please choose a different time.
                      </p>
                    )}

                    <p className="text-xs text-muted-foreground">
                      Providers confirm the estimated duration when they accept the job, and they aim to reach within 10–15 minutes of your selected time. You can call them directly if you need clarification.
                    </p>
                  </>
                )}
              </div>

              {/* Address */}
              <div className="space-y-3">
                <Label>Service Address *</Label>

                {addressLoading ? (
                  <p className="text-sm text-muted-foreground">Loading your saved addresses...</p>
                ) : (
                  <>
                    {addresses.length > 0 && (
                      <Select value={selectedAddressId ?? 'new'} onValueChange={handleAddressSelect}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select an address" />
                        </SelectTrigger>
                        <SelectContent>
                          {addresses.map((addr) => {
                            const key = getAddressKey(addr);
                            return (
                              <SelectItem key={key} value={key}>
                                {`${addr.label} • ${[addr.street, addr.city].filter(Boolean).join(', ')}`}
                              </SelectItem>
                            );
                          })}
                          <SelectItem value="new">+ Add new address</SelectItem>
                        </SelectContent>
                      </Select>
                    )}

                    {addresses.length === 0 && (
                      <p className="text-sm text-muted-foreground">
                        You haven't saved any addresses yet. Add one below to continue.
                      </p>
                    )}
                  </>
                )}

                {(!addressLoading && (selectedAddressId === 'new' || addresses.length === 0)) && (
                  <div className="space-y-3 rounded-md border bg-muted/20 p-4">
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-muted-foreground">Label</Label>
                        <Input
                          value={newAddressDetails.label}
                          onChange={(e) =>
                            setNewAddressDetails((prev) => ({
                              ...prev,
                              label: e.target.value,
                            }))
                          }
                          placeholder="e.g., Home, Office"
                        />
                      </div>

                      <div className="space-y-1 md:col-span-2">
                        <Label className="text-xs font-medium text-muted-foreground">Street / Area</Label>
                        <Input
                          value={newAddressDetails.street}
                          onChange={(e) =>
                            setNewAddressDetails((prev) => ({
                              ...prev,
                              street: e.target.value,
                            }))
                          }
                          placeholder="House / Apartment, Street name"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-muted-foreground">City</Label>
                        <Input
                          value={newAddressDetails.city}
                          onChange={(e) =>
                            setNewAddressDetails((prev) => ({
                              ...prev,
                              city: e.target.value,
                            }))
                          }
                          placeholder="City"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-muted-foreground">State</Label>
                        <Input
                          value={newAddressDetails.state}
                          onChange={(e) =>
                            setNewAddressDetails((prev) => ({
                              ...prev,
                              state: e.target.value,
                            }))
                          }
                          placeholder="State"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label className="text-xs font-medium text-muted-foreground">Pincode</Label>
                        <Input
                          value={newAddressDetails.pincode}
                          onChange={(e) =>
                            setNewAddressDetails((prev) => ({
                              ...prev,
                              pincode: e.target.value.replace(/[^0-9]/g, '').slice(0, 6),
                            }))
                          }
                          placeholder="6-digit pincode"
                          inputMode="numeric"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="make-primary"
                        className="h-4 w-4 rounded border border-muted-foreground"
                        checked={newAddressDetails.makePrimary || addresses.length === 0}
                        onChange={(e) =>
                          setNewAddressDetails((prev) => ({
                            ...prev,
                            makePrimary: e.target.checked,
                          }))
                        }
                      />
                      <Label htmlFor="make-primary" className="text-sm text-muted-foreground">
                        Make this my primary address
                      </Label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {addresses.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            const primary = addresses.find((addr) => addr.isPrimary) ?? addresses[0];
                            if (primary) {
                              handleAddressSelect(getAddressKey(primary));
                            } else {
                              setSelectedAddressId(undefined);
                            }
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                      <Button
                        type="button"
                        onClick={handleSaveNewAddress}
                        disabled={savingNewAddress}
                      >
                        {savingNewAddress ? 'Saving...' : 'Save & Use Address'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {/* Notes */}
              <div className="space-y-2">
                <Label htmlFor="notes">Additional Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any specific requirements or instructions"
                  rows={3}
                />
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate('/user/browse')}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting} className="flex-1">
                  {submitting ? 'Creating...' : 'Confirm Booking'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default NewBooking;
