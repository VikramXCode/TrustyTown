import { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Calendar as CalendarIcon, Clock, User, MapPin, Phone, Mail, Timer, Flag, Loader2, Pin, PinOff } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import api from '@/lib/api';
import { toast } from 'sonner';
import { useSocket } from '@/contexts/SocketContext';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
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

interface ReferralCandidate {
  _id: string;
  name: string;
  shopName?: string;
  category?: string;
  rating?: number;
  referralSuccessRate?: number;
}

const MAX_CLOSE_REFERRAL_RESULTS = 5;
const REFERRAL_COMMISSION_MAX = 10;

const normalizeText = (value?: string | null) => (value ? value.trim().toLowerCase() : '');

const levenshteinDistance = (a: string, b: string) => {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const previousRow = Array.from({ length: b.length + 1 }, (_, index) => index);
  const currentRow = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    currentRow[0] = i;
    const charA = a.charCodeAt(i - 1);

    for (let j = 1; j <= b.length; j += 1) {
      const charB = b.charCodeAt(j - 1);
      const substitutionCost = charA === charB ? 0 : 1;

      const insertCost = currentRow[j - 1] + 1;
      const deleteCost = previousRow[j] + 1;
      const substituteCost = previousRow[j - 1] + substitutionCost;

      currentRow[j] = Math.min(insertCost, deleteCost, substituteCost);
    }

    for (let j = 0; j <= b.length; j += 1) {
      previousRow[j] = currentRow[j];
    }
  }

  return previousRow[b.length];
};

const computeReferralMatchScore = (candidate: ReferralCandidate, term: string) => {
  const normalizedTerm = normalizeText(term);
  if (!normalizedTerm) {
    return { rank: 5, distance: 0 };
  }

  const fields = [candidate.shopName, candidate.name]
    .map(normalizeText)
    .filter((value): value is string => Boolean(value));

  if (fields.length === 0) {
    return { rank: 5, distance: Number.POSITIVE_INFINITY };
  }

  let rank = 4;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const field of fields) {
    if (field === normalizedTerm) {
      return { rank: 0, distance: 0 };
    }

    if (field.startsWith(normalizedTerm)) {
      rank = Math.min(rank, 1);
    }

    if (field.includes(normalizedTerm)) {
      rank = Math.min(rank, 2);
    }

    const words = normalizedTerm.split(/\s+/).filter(Boolean);
    if (words.length > 1 && words.every((word) => field.includes(word))) {
      rank = Math.min(rank, 3);
    }

    const distance = levenshteinDistance(field, normalizedTerm);
    if (distance < bestDistance) {
      bestDistance = distance;
    }
  }

  if (!Number.isFinite(bestDistance)) {
    bestDistance = Number.POSITIVE_INFINITY;
  }

  return { rank, distance: bestDistance };
};

const getStatusColor = (status?: string) => {
  switch (status) {
    case 'pending':
      return 'bg-amber-500 text-white';
    case 'confirmed':
      return 'bg-blue-600 text-white';
    case 'working':
      return 'bg-indigo-600 text-white';
    case 'completed':
      return 'bg-emerald-600 text-white';
    case 'cancelled':
    case 'declined':
      return 'bg-rose-600 text-white';
    case 'reschedule':
      return 'bg-purple-600 text-white';
    default:
      return 'bg-slate-500 text-white';
  }
};

export const ProviderBookings = () => {
  const [activeTab, setActiveTab] = useState('all');
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [bookingToConfirm, setBookingToConfirm] = useState<string | null>(null);
  const [confirmSubmitting, setConfirmSubmitting] = useState(false);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [bookingToReport, setBookingToReport] = useState<any>(null);
  const [workDetailsOpen, setWorkDetailsOpen] = useState(false);
  const [workDescription, setWorkDescription] = useState('');
  const [laborCost, setLaborCost] = useState('');
  const [items, setItems] = useState<{name: string; cost: string}[]>([{name: '', cost: ''}]);
  const [bookingForWork, setBookingForWork] = useState<any>(null);
  const [rescheduleDialogOpen, setRescheduleDialogOpen] = useState(false);
  const [rescheduleBooking, setRescheduleBooking] = useState<any>(null);
  const [rescheduleDate, setRescheduleDate] = useState<Date | undefined>(undefined);
  const [rescheduleHour, setRescheduleHour] = useState<string | undefined>(undefined);
  const [rescheduleMinute, setRescheduleMinute] = useState<number | undefined>(undefined);
  const [rescheduleMeridiem, setRescheduleMeridiem] = useState<'AM' | 'PM' | undefined>(undefined);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);
  const [rescheduleActionLoading, setRescheduleActionLoading] = useState<string | null>(null);
  const [rescheduleBusyWindows, setRescheduleBusyWindows] = useState<Array<{ start: string; end: string }>>([]);
  const [rescheduleDatePickerOpen, setRescheduleDatePickerOpen] = useState(false);
  const { socket } = useSocket();
  const location = useLocation();
  const navigate = useNavigate();
  const [pendingWorkDetailsId, setPendingWorkDetailsId] = useState<string | null>(null);
  const [referralEnabled, setReferralEnabled] = useState(false);
  const [referralCandidates, setReferralCandidates] = useState<ReferralCandidate[]>([]);
  const [referralCandidatesLoading, setReferralCandidatesLoading] = useState(false);
  const [selectedReferralId, setSelectedReferralId] = useState<string | undefined>(undefined);
  const [referralSearchTerm, setReferralSearchTerm] = useState('');
  const [referralCommission, setReferralCommission] = useState('');
  const [referralCommissionError, setReferralCommissionError] = useState<string | null>(null);
  const [shouldPinReferral, setShouldPinReferral] = useState(true);
  const [pinnedReferralIds, setPinnedReferralIds] = useState<string[]>([]);
  const [referralTierCap, setReferralTierCap] = useState<number | null>(null);
  const [pinningReferralId, setPinningReferralId] = useState<string | null>(null);
  const referralRequestIdRef = useRef(0);
  const referralSearchTimeoutRef = useRef<number>();

  const commissionUpperBound = useMemo(
    () => Math.min(
      typeof referralTierCap === 'number' ? referralTierCap : REFERRAL_COMMISSION_MAX,
      REFERRAL_COMMISSION_MAX
    ),
    [referralTierCap]
  );

  const validateReferralCommission = useCallback((value: string) => {
    const trimmed = value.trim();

    if (!trimmed) {
      setReferralCommissionError(null);
      return null;
    }

    const numeric = Number(trimmed);
    if (!Number.isFinite(numeric)) {
      const message = 'Commission percent must be a number';
      setReferralCommissionError(message);
      return message;
    }

    if (numeric < 0) {
      const message = 'Commission percent cannot be negative';
      setReferralCommissionError(message);
      return message;
    }

    if (numeric > commissionUpperBound) {
      const message = `Commission percent cannot exceed ${commissionUpperBound}%`;
      setReferralCommissionError(message);
      return message;
    }

    setReferralCommissionError(null);
    return null;
  }, [commissionUpperBound]);

  const referralSuggestions = useMemo(() => {
    if (referralCandidates.length === 0) {
      return [] as ReferralCandidate[];
    }

    const term = referralSearchTerm.trim();
    const alphabetical = [...referralCandidates].sort((a, b) => {
      const labelA = normalizeText(a.shopName || a.name || '');
      const labelB = normalizeText(b.shopName || b.name || '');
      return labelA.localeCompare(labelB);
    });

    if (!term) {
      return alphabetical;
    }

    const scored = referralCandidates.map((candidate) => ({
      candidate,
      score: computeReferralMatchScore(candidate, term),
    }));

    const sortByScore = (a: { candidate: ReferralCandidate; score: { rank: number; distance: number } }, b: { candidate: ReferralCandidate; score: { rank: number; distance: number } }) => {
      if (a.score.rank !== b.score.rank) {
        return a.score.rank - b.score.rank;
      }

      if (a.score.distance !== b.score.distance) {
        return a.score.distance - b.score.distance;
      }

      const labelA = normalizeText(a.candidate.shopName || a.candidate.name || '');
      const labelB = normalizeText(b.candidate.shopName || b.candidate.name || '');
      return labelA.localeCompare(labelB);
    };

    const directMatches = scored
      .filter(({ score }) => score.rank <= 2)
      .sort(sortByScore)
      .map(({ candidate }) => candidate);

    const closestMatches = scored
      .filter(({ score }) => score.rank > 2)
      .sort(sortByScore)
      .slice(0, MAX_CLOSE_REFERRAL_RESULTS)
      .map(({ candidate }) => candidate);

    return directMatches.length > 0
      ? [...directMatches, ...closestMatches]
      : [...closestMatches, ...directMatches];
  }, [referralCandidates, referralSearchTerm]);

  const selectedReferral = useMemo(() => {
    if (!selectedReferralId) {
      return undefined;
    }
    return referralCandidates.find((candidate) => candidate._id === selectedReferralId);
  }, [referralCandidates, selectedReferralId]);

  const selectedReferralLabel = useMemo(() => {
    if (!selectedReferral) {
      return '';
    }
    return selectedReferral.shopName || selectedReferral.name || '';
  }, [selectedReferral]);

  const selectedReferralPinned = useMemo(() => {
    if (!selectedReferralId) {
      return false;
    }
    return pinnedReferralIds.includes(selectedReferralId);
  }, [pinnedReferralIds, selectedReferralId]);

  const loadBookings = async (status: string) => {
    setLoading(true);
    try {
      const params = status && status !== 'all' ? { status } : undefined;
      const { data } = await api.get('/api/provider/bookings', { params });
      setBookings(data?.data || data || []);
    } catch (e) {
      console.error('Failed to fetch provider bookings', e);
      toast.error('Failed to load bookings');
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

  useEffect(() => {
    const state = location.state as { openWorkDetailsFor?: string } | undefined;
    if (state?.openWorkDetailsFor) {
      setPendingWorkDetailsId(state.openWorkDetailsFor);
      navigate(location.pathname, { replace: true });
    }
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await api.get('/api/provider/profile');
        const profile = response.data?.data || response.data;
        if (!profile) return;

        const pinned = Array.isArray(profile.pinnedProviders)
          ? profile.pinnedProviders
              .map((entry: any) => (typeof entry === 'string' ? entry : entry?._id))
              .filter((value: string | undefined): value is string => Boolean(value))
          : [];
        setPinnedReferralIds(pinned);

        if (typeof profile.referralTierMaxPercent === 'number') {
          setReferralTierCap(profile.referralTierMaxPercent);
          setReferralCommission((prev) => (
            prev
              ? prev
              : Math.min(profile.referralTierMaxPercent, REFERRAL_COMMISSION_MAX).toString()
          ));
        }
      } catch (error) {
        console.warn('Failed to load provider profile', error);
      }
    };

    fetchProfile();
  }, []);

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

  const fetchReferralCandidates = useCallback(async (bookingInfo: any, searchTerm: string) => {
    if (!bookingInfo) {
      return;
    }

    const categoryParam = bookingInfo.serviceType || bookingInfo?.provider?.category;
    const params: Record<string, any> = {};
    if (categoryParam) params.category = categoryParam;
    if (searchTerm) params.search = searchTerm;

    const requestId = ++referralRequestIdRef.current;
    setReferralCandidatesLoading(true);

    try {
      const response = await api.get('/api/users/providers', { params });
      const payload = response.data?.data || response.data || [];
      const currentProviderId = bookingInfo?.provider && typeof bookingInfo.provider === 'object'
        ? bookingInfo.provider._id
        : bookingInfo?.provider;

      let candidates: ReferralCandidate[] = [];
      if (Array.isArray(payload)) {
        const seenIds = new Set<string>();
        const orderedCandidates: ReferralCandidate[] = [];
        const byName = new Map<string, ReferralCandidate>();

        for (const rawCandidate of payload) {
          const candidateId = rawCandidate?._id;
          if (!candidateId || candidateId === currentProviderId || seenIds.has(candidateId)) {
            continue;
          }

          seenIds.add(candidateId);
          const candidateData: ReferralCandidate = {
            _id: candidateId,
            name: rawCandidate.name,
            shopName: rawCandidate.shopName,
            category: rawCandidate.category,
            rating: rawCandidate.rating,
            referralSuccessRate: rawCandidate.referralSuccessRate,
          };

          const nameKey = normalizeText(candidateData.shopName || candidateData.name || '');
          if (!nameKey) {
            orderedCandidates.push(candidateData);
            continue;
          }

          const existing = byName.get(nameKey);
          if (!existing) {
            byName.set(nameKey, candidateData);
            orderedCandidates.push(candidateData);
            continue;
          }

          const existingIsPinned = pinnedReferralIds.includes(existing._id);
          const candidateIsPinned = pinnedReferralIds.includes(candidateData._id);

          if (!existingIsPinned && candidateIsPinned) {
            const index = orderedCandidates.findIndex((entry) => entry._id === existing._id);
            if (index !== -1) {
              orderedCandidates[index] = candidateData;
            }
            byName.set(nameKey, candidateData);
          }
        }

        candidates = orderedCandidates;
      }

      if (referralRequestIdRef.current !== requestId) {
        return;
      }

      setReferralCandidates(candidates);
      if (selectedReferralId && !candidates.some((candidate) => candidate._id === selectedReferralId)) {
        setSelectedReferralId(undefined);
      }
    } catch (error) {
      if (referralRequestIdRef.current !== requestId) {
        return;
      }

      if (!searchTerm) {
        toast.error('Failed to load referral providers');
      }
      setReferralCandidates([]);
      setSelectedReferralId(undefined);
    } finally {
      if (referralRequestIdRef.current === requestId) {
        setReferralCandidatesLoading(false);
      }
    }
  }, [pinnedReferralIds, selectedReferralId, toast]);

  const handleReferralCandidateSelect = useCallback((candidate: ReferralCandidate) => {
    setSelectedReferralId(candidate._id);
    const label = candidate.shopName || candidate.name || '';
    setReferralSearchTerm(label);
    const isAlreadyPinned = pinnedReferralIds.includes(candidate._id);
    setShouldPinReferral(!isAlreadyPinned);
  }, [pinnedReferralIds]);

  const handleReferralSearchKeyDown = useCallback((event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') {
      return;
    }

    const topMatch = referralSuggestions[0];
    if (!topMatch) {
      return;
    }

    event.preventDefault();
    handleReferralCandidateSelect(topMatch);
  }, [handleReferralCandidateSelect, referralSuggestions]);

  const handleToggleCandidatePin = useCallback(async (candidate: ReferralCandidate) => {
    const candidateId = candidate._id;
    const isPinned = pinnedReferralIds.includes(candidateId);
    setPinningReferralId(candidateId);

    try {
      if (!isPinned) {
        const response = await api.post(`/api/provider/referrals/pinned/${candidateId}`);
        const nextIds = Array.isArray(response.data?.data)
          ? response.data.data.map((value: any) => value?.toString?.() ?? value)
          : [...pinnedReferralIds, candidateId];
        setPinnedReferralIds(nextIds);
        if (selectedReferralId === candidateId) {
          setShouldPinReferral(false);
        }
        toast.success('Provider pinned');
      } else {
        const response = await api.delete(`/api/provider/referrals/pinned/${candidateId}`);
        const nextIds = Array.isArray(response.data?.data)
          ? response.data.data.map((value: any) => value?.toString?.() ?? value)
          : pinnedReferralIds.filter((id) => id !== candidateId);
        setPinnedReferralIds(nextIds);
        if (selectedReferralId === candidateId) {
          setShouldPinReferral(false);
        }
        toast.success('Provider unpinned');
      }
    } catch (error: any) {
      const message = error?.response?.data?.message || (isPinned ? 'Failed to unpin provider' : 'Failed to pin provider');
      toast.error(message);
    } finally {
      setPinningReferralId(null);
    }
  }, [pinnedReferralIds, selectedReferralId, toast]);

  const handleReferralSuggestionKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>, candidate: ReferralCandidate) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleReferralCandidateSelect(candidate);
    }
  }, [handleReferralCandidateSelect]);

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
      return 'You are free at the start of this hour.';
    }

    return `Next free slot after ${formatISTTime(new Date(candidateMs))}.`;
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

  useEffect(() => {
    if (!referralEnabled) {
      if (referralSearchTimeoutRef.current !== undefined) {
        window.clearTimeout(referralSearchTimeoutRef.current);
        referralSearchTimeoutRef.current = undefined;
      }
      setSelectedReferralId(undefined);
      setReferralSearchTerm('');
      setReferralCommission('');
      setReferralCommissionError(null);
      setShouldPinReferral(true);
      setReferralCandidates([]);
      setReferralCandidatesLoading(false);
      return;
    }

    if (!rescheduleBooking) {
      return;
    }

    if (!referralCommission) {
      const defaultValue = commissionUpperBound > 0 ? commissionUpperBound.toString() : '';
      setReferralCommission(defaultValue);
      validateReferralCommission(defaultValue);
      return;
    }

    validateReferralCommission(referralCommission);
  }, [commissionUpperBound, referralCommission, referralEnabled, rescheduleBooking, validateReferralCommission]);

  useEffect(() => {
    if (!referralEnabled || !rescheduleBooking) {
      return undefined;
    }

    if (referralSearchTimeoutRef.current !== undefined) {
      window.clearTimeout(referralSearchTimeoutRef.current);
    }

    const timeoutId = window.setTimeout(() => {
      void fetchReferralCandidates(rescheduleBooking, referralSearchTerm.trim());
    }, 250);

    referralSearchTimeoutRef.current = timeoutId;

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [fetchReferralCandidates, referralEnabled, referralSearchTerm, rescheduleBooking]);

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

  const openRescheduleDialog = (booking: any) => {
    setRescheduleBooking(booking);
    setRescheduleReason('');
    setReferralEnabled(false);
    setReferralCandidates([]);
    setRescheduleDatePickerOpen(false);
    setRescheduleDialogOpen(true);

    const providerId = booking.provider?._id || booking.provider;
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
      toast.error('Select a new time');
      return;
    }
    if (!rescheduleReason.trim()) {
      toast.error('Reason is required');
      return;
    }
    if (!rescheduleDate || !rescheduleHour || rescheduleMinute === undefined || !rescheduleMeridiem) {
      toast.error('Choose date, hour, and minutes');
      return;
    }

    const hour24 = rescheduleHour24;
    if (hour24 === null) {
      toast.error('Pick a valid hour');
      return;
    }

    if (isRescheduleMinuteDisabled(rescheduleMinute)) {
      toast.error('Slot unavailable, choose another time');
      return;
    }

    const selected = createISTDateTime(rescheduleDate, hour24, rescheduleMinute);

    let referralPayload: { providerId: string; commissionPercent: number; isPinned: boolean } | null = null;
    if (referralEnabled) {
      if (!selectedReferralId) {
        toast.error('Select a referral provider');
        return;
      }

      const commissionRawInput = typeof referralCommission === 'string' ? referralCommission : '';
      const commissionInput = commissionRawInput.trim();
      if (!commissionInput) {
        const message = 'Enter a commission percent';
        setReferralCommissionError(message);
        toast.error(message);
        return;
      }

      setReferralCommission(commissionInput);

      const validationError = validateReferralCommission(commissionInput);
      if (validationError) {
        toast.error(validationError);
        return;
      }

      const commissionValue = Number(commissionInput);

      const alreadyPinned = pinnedReferralIds.includes(selectedReferralId);
      let finalPinned = alreadyPinned;

      if (!alreadyPinned && shouldPinReferral) {
        try {
          await api.post(`/api/provider/referrals/pinned/${selectedReferralId}`);
          finalPinned = true;
          setPinnedReferralIds((prev) => (prev.includes(selectedReferralId) ? prev : [...prev, selectedReferralId]));
        } catch (error: any) {
          const message = error?.response?.data?.message || 'Failed to pin provider';
          toast.error(message);
          return;
        }
      }

      referralPayload = {
        providerId: selectedReferralId,
        commissionPercent: commissionValue,
        isPinned: finalPinned,
      };
    }

    setRescheduleSubmitting(true);
    try {
      const payload: Record<string, any> = {
        scheduledTime: selected.toISOString(),
        reason: rescheduleReason.trim(),
      };

      if (referralPayload) {
        payload.referral = referralPayload;
      }

      await api.post(`/api/bookings/${rescheduleBooking._id}/reschedule`, payload);
      setRescheduleDialogOpen(false);
      setRescheduleBooking(null);
      setRescheduleDate(undefined);
      setRescheduleHour(undefined);
      setRescheduleMinute(undefined);
      setRescheduleMeridiem(undefined);
      setRescheduleBusyWindows([]);
      setRescheduleReason('');
      setReferralEnabled(false);
      setReferralCandidates([]);
      setSelectedReferralId(undefined);
      setReferralCommission(commissionUpperBound > 0 ? commissionUpperBound.toString() : '');
      setReferralCommissionError(null);
      setShouldPinReferral(true);
      toast.success('Reschedule request sent');
      await loadBookings(activeTab);
    } catch (error: any) {
      const message = error?.response?.data?.message || 'Failed to request reschedule';
      toast.error(message);
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const respondToReschedule = async (bookingId: string, action: 'accept' | 'decline' | 'cancel') => {
    setRescheduleActionLoading(`${bookingId}:${action}`);
    try {
      await api.post(`/api/bookings/${bookingId}/reschedule/respond`, { action });
      toast.success(action === 'accept' ? 'Reschedule approved' : action === 'decline' ? 'Reschedule declined' : 'Request withdrawn');
      await loadBookings(activeTab);
    } catch (error: any) {
      const message = error?.response?.data?.message || 'Failed to update reschedule';
      toast.error(message);
    } finally {
      setRescheduleActionLoading(null);
    }
  };

  useEffect(() => {
    loadBookings(activeTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    if (!socket) return;
    const onNew = (booking: any) => {
      console.log('📥 Received newBooking:', booking._id, 'Hidden:', booking.hiddenFromProvider);
      setBookings((prev) => [booking, ...prev]);
      toast.message('New booking request');
    };
    const onUpdate = (updatedBooking: any) => {
      console.log('📥 Received bookingUpdate:', updatedBooking._id, 'Status:', updatedBooking.status, 'Hidden:', updatedBooking.hiddenFromProvider);
      // Always update booking in state (show all cancellations)
      setBookings((prev) => prev.map((b) => b._id === updatedBooking._id ? updatedBooking : b));
      toast.message(`Booking ${updatedBooking.status}`);
    };
    socket.on('newBooking', onNew);
    socket.on('bookingUpdate', onUpdate);
    return () => {
      socket.off('newBooking', onNew);
      socket.off('bookingUpdate', onUpdate);
    };
  }, [socket, toast]);

  const filteredBookings = useMemo(() => {
    const priority: Record<string, number> = {
      pending: 0,
      confirmed: 2,
      completed: 3,
    };

    return [...bookings].sort((a, b) => {
      const priorityDiff = (priority[a.status] ?? 4) - (priority[b.status] ?? 4);
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      const timeA = new Date(a.scheduledTime).getTime();
      const timeB = new Date(b.scheduledTime).getTime();

      if (Number.isNaN(timeA) && Number.isNaN(timeB)) {
        return 0;
      }
      if (Number.isNaN(timeA)) {
        return 1;
      }
      if (Number.isNaN(timeB)) {
        return -1;
      }

      return timeA - timeB;
    });
  }, [bookings]);

  const statusMessages: Record<string, string> = useMemo(() => ({
    confirmed: 'Booking confirmed',
    working: 'Work started',
    completed: 'Booking marked completed',
    declined: 'Booking declined',
    cancelled: 'Booking cancelled',
  }), []);

  const updateStatus = async (bookingId: string, status: string, extra?: any) => {
    try {
      const { data } = await api.patch(`/api/provider/bookings/${bookingId}/status`, { status, ...extra });
      const updatedBooking = data?.data || data;

      setBookings((prev) => {
        if (!Array.isArray(prev) || prev.length === 0) {
          return updatedBooking ? [updatedBooking] : prev;
        }

        const exists = prev.some((b) => b._id === bookingId);
        if (!exists) {
          if (updatedBooking && (activeTab === 'all' || activeTab === updatedBooking.status)) {
            return [updatedBooking, ...prev];
          }
          return prev;
        }

        return prev.map((b) => (b._id === bookingId ? { ...b, ...updatedBooking } : b));
      });

      const message = statusMessages[status] || 'Booking updated';
      toast.success(message);
      return updatedBooking || true;
    } catch (e:any) {
      console.error('Failed to update booking status', e);
      const errorData = e?.response?.data;
      
      // If booking was cancelled, remove it from the list
      if (errorData?.bookingStatus === 'cancelled') {
        setBookings((prev) => prev.filter((b) => b._id !== bookingId));
        toast.error(errorData?.message || 'Booking was cancelled by customer');
      } else {
        toast.error(errorData?.message || 'Failed to update status');
      }
      return null;
    }
  };

  const openConfirmDialog = (id: string) => {
    const target = bookings.find((booking) => booking._id === id);
    if (target?.durationMinutes) {
      setDurationMinutes(target.durationMinutes.toString());
    } else {
      setDurationMinutes('60');
    }
    setBookingToConfirm(id);
    setConfirmDialogOpen(true);
  };
  const handleConfirmSubmit = async () => {
    if (!bookingToConfirm) return;
    const dur = parseInt(durationMinutes, 10);
    if (!dur || isNaN(dur) || dur <= 0) {
      toast.error('Enter valid duration');
      return;
    }
    setConfirmSubmitting(true);
    const result = await updateStatus(bookingToConfirm, 'confirmed', { durationMinutes: dur });
    setConfirmSubmitting(false);
    if (!result) {
      return;
    }
    setConfirmDialogOpen(false);
    setBookingToConfirm(null);
    setDurationMinutes('60');
    if (activeTab === 'pending') {
      setActiveTab('confirmed');
    }
  };

  const handleStartWorking = async (bookingId: string) => {
    const updated = await updateStatus(bookingId, 'working');
    if (!updated) {
      return;
    }
    if (activeTab === 'confirmed') {
      setActiveTab('working');
    }
  };

  const openReportDialog = (booking: any) => {
    setBookingToReport(booking);
    setReportDialogOpen(true);
  };

  const handleReportSubmit = async () => {
    if (!bookingToReport || !reportReason || !reportDescription) {
      toast.error('Please fill all fields');
      return;
    }

    try {
      await api.post('/api/provider/report-user', {
        userId: bookingToReport.user._id || bookingToReport.user,
        bookingId: bookingToReport._id,
        reason: reportReason,
        description: reportDescription,
      });

      toast.success('Report submitted successfully');
      setReportDialogOpen(false);
      setBookingToReport(null);
      setReportReason('');
      setReportDescription('');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to submit report');
    }
  };

  const openWorkDetailsDialog = useCallback((booking: any) => {
    setBookingForWork(booking);
    if (booking.workDetails) {
      setWorkDescription(booking.workDetails.description || '');
      setLaborCost(booking.workDetails.laborCost?.toString() || '');
      setItems(
        booking.workDetails.itemsUsed?.length
          ? booking.workDetails.itemsUsed.map((item: any) => ({
              name: item?.name || '',
              cost:
                item?.cost === undefined || item?.cost === null
                  ? ''
                  : typeof item.cost === 'number'
                    ? item.cost.toString()
                    : String(item.cost),
            }))
          : [{ name: '', cost: '' }]
      );
    } else {
      setWorkDescription('');
      setLaborCost('');
      setItems([{ name: '', cost: '' }]);
    }
    setWorkDetailsOpen(true);
  }, [setBookingForWork, setWorkDescription, setLaborCost, setItems, setWorkDetailsOpen]);

  const handleWorkDetailsSubmit = async () => {
    if (!bookingForWork || !workDescription) {
      toast.error('Please provide work description');
      return;
    }

    try {
      const itemsUsed = items.filter(i => i.name && i.cost).map(i => ({name: i.name, cost: parseFloat(i.cost)}));
      await api.patch(`/api/provider/bookings/${bookingForWork._id}/work-details`, {
        description: workDescription,
        laborCost: parseFloat(laborCost) || 0,
        itemsUsed,
      });

      toast.success('Work details saved successfully');
      setWorkDetailsOpen(false);
      loadBookings(activeTab);
      setWorkDescription('');
      setLaborCost('');
      setItems([{name: '', cost: ''}]);
      setBookingForWork(null);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to save work details');
    }
  };

  useEffect(() => {
    if (!pendingWorkDetailsId) {
      return;
    }
    const target = bookings.find((booking) => booking._id === pendingWorkDetailsId);
    if (!target) {
      return;
    }
    openWorkDetailsDialog(target);
    setPendingWorkDetailsId(null);
  }, [pendingWorkDetailsId, bookings, openWorkDetailsDialog]);

  const addItem = () => setItems([...items, {name: '', cost: ''}]);
  const removeItem = (index: number) => setItems(items.filter((_, i) => i !== index));
  const updateItem = (index: number, field: 'name' | 'cost', value: string) => {
    const newItems = [...items];
    newItems[index][field] = value;
    setItems(newItems);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Bookings & Requests</h1>
        <p className="text-muted-foreground">Manage all your service bookings</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="pending">Pending</TabsTrigger>
          <TabsTrigger value="confirmed">Confirmed</TabsTrigger>
          <TabsTrigger value="working">Working</TabsTrigger>
          <TabsTrigger value="completed">Completed</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="space-y-4 mt-6">
          {loading ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <p className="text-muted-foreground">Loading...</p>
              </CardContent>
            </Card>
          ) : filteredBookings.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <p className="text-muted-foreground">No bookings found in this category</p>
              </CardContent>
            </Card>
          ) : (
            filteredBookings.map((booking: any) => (
              <Card key={booking._id} className="overflow-hidden">
                <div className={`h-1 ${getStatusColor(booking.status)}`} />
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <User className="h-5 w-5" />
                        {booking?.user?.name || 'Customer'}
                      </CardTitle>
                      <div className="flex gap-2 mt-2">
                        <Badge variant="outline">{booking.serviceType}</Badge>
                        <Badge className={getStatusColor(booking.status)}>
                          {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                        </Badge>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-primary">₹{booking.estimatedPrice}</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Contact Info */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Phone className="h-4 w-4" />
                      <span>{booking?.user?.phone || '-'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="h-4 w-4" />
                      <span>{booking?.user?.email || '-'}</span>
                    </div>
                  </div>

                  {/* Date & Time */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <CalendarIcon className="h-4 w-4" />
                      <span>{new Date(booking.scheduledTime).toLocaleDateString('en-IN', { 
                        weekday: 'short', 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric' 
                      })}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      <span>{new Date(booking.scheduledTime).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>

                  {/* Address */}
                  <div className="flex items-start gap-2 text-sm text-muted-foreground">
                    <MapPin className="h-4 w-4 mt-0.5" />
                    <span>{booking.address}</span>
                  </div>

                  {/* Notes */}
                  {booking.notes && (
                    <div className="bg-muted p-3 rounded-md">
                      <p className="text-sm font-medium mb-1">Notes:</p>
                      <p className="text-sm text-muted-foreground">{booking.notes}</p>
                    </div>
                  )}

                  {/* Cancellation Reason */}
                  {booking.status === 'cancelled' && booking.cancellationReason && (
                    <div className="bg-red-50 border border-red-200 p-3 rounded-md">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-red-900 mb-1">Cancellation Reason:</p>
                          <p className="text-sm text-red-700">{booking.cancellationReason}</p>
                          {booking.cancelledBy && (
                            <p className="text-xs text-red-600 mt-1">Cancelled by: {booking.cancelledBy}</p>
                          )}
                        </div>
                        {booking.cancelledBy === 'user' && (
                          <Button
                            size="sm"
                            variant="destructive"
                            className="ml-2"
                            onClick={() => openReportDialog(booking)}
                          >
                            <Flag className="h-4 w-4 mr-1" />
                            Report
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {booking.reschedule?.status === 'pending' && booking.reschedule.requestedBy === 'user' && (
                    <div className="bg-blue-50 border border-blue-200 p-4 rounded space-y-3">
                      <p className="text-sm font-medium text-blue-900">Customer requested a new time.</p>
                      <div className="text-sm text-blue-900">
                        <p>Proposed time: {formatDisplayDateTime(booking.reschedule.proposedTime)}</p>
                        {booking.reschedule.reason && <p className="mt-1">Note: {booking.reschedule.reason}</p>}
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

                  {booking.reschedule?.status === 'pending' && booking.reschedule.requestedBy === 'provider' && (
                    <div className="bg-yellow-50 border border-yellow-200 p-4 rounded space-y-2">
                      <p className="text-sm font-medium text-yellow-900">Waiting for customer confirmation.</p>
                      <p className="text-sm text-yellow-900">Proposed time: {formatDisplayDateTime(booking.reschedule.proposedTime)}</p>
                      {booking.reschedule.reason && (
                        <p className="text-sm text-yellow-900">Reason: {booking.reschedule.reason}</p>
                      )}
                      {booking.reschedule.referral && (
                        <div className="rounded-md border border-yellow-200/70 bg-white/70 px-3 py-2 text-xs text-yellow-900">
                          <p className="text-sm font-semibold text-yellow-900">Referral shared</p>
                          <p>
                            {booking.reschedule.referral.provider?.name || booking.reschedule.referral.providerName || 'Selected provider'}
                            {(() => {
                              const shop = booking.reschedule.referral.provider?.shopName || booking.reschedule.referral.providerShopName;
                              return shop ? ` – ${shop}` : '';
                            })()}
                          </p>
                          {typeof booking.reschedule.referral.commissionPercent === 'number' && (
                            <p>Commission: {booking.reschedule.referral.commissionPercent}%</p>
                          )}
                          {booking.reschedule.referral.isPinned && (
                            <p className="font-medium text-yellow-800">Pinned provider</p>
                          )}
                        </div>
                      )}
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

                  {/* Action Buttons */}
                  <div className="flex gap-2 pt-2">
                    {booking.status === 'pending' && (
                      <>
                        <Button className="flex-1" onClick={() => openConfirmDialog(booking._id)}>Confirm Booking</Button>
                        <Button
                          variant="outline"
                          className="flex-1"
                          onClick={() => {
                            void updateStatus(booking._id, 'declined');
                          }}
                        >
                          Decline
                        </Button>
                        <Button
                          variant="outline"
                          className="flex-1"
                          onClick={() => openRescheduleDialog(booking)}
                          disabled={booking.reschedule?.status === 'pending'}
                        >
                          Request Reschedule
                        </Button>
                      </>
                    )}
                    {booking.status === 'confirmed' && (
                      <>
                        <Button className="flex-1" onClick={() => { void handleStartWorking(booking._id); }}>Start Working</Button>
                        <Button
                          variant="outline"
                          className="flex-1"
                          onClick={() => openRescheduleDialog(booking)}
                          disabled={booking.reschedule?.status === 'pending'}
                        >
                          Reschedule
                        </Button>
                      </>
                    )}
                    {booking.status === 'working' && (
                      <>
                        <Button variant="outline" className="flex-1" onClick={() => openWorkDetailsDialog(booking)}>
                          {booking.workDetails ? 'View/Edit Work Details' : 'Add Work Details'}
                        </Button>
                        <Button
                          className="flex-1 bg-green-600 hover:bg-green-700"
                          onClick={() => {
                            void updateStatus(booking._id, 'completed');
                          }}
                        >
                          Mark as Completed
                        </Button>
                      </>
                    )}
                    {booking.status === 'completed' && (
                      <Button variant="outline" className="flex-1" onClick={() => openWorkDetailsDialog(booking)}>
                        {booking.workDetails ? 'View/Edit Work Details' : 'Add Work Details'}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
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
          <p className="text-sm text-muted-foreground">Enter how many minutes you will be busy. New bookings will be blocked during this window.</p>
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-muted-foreground" />
            <Input type="number" min={5} max={1440} value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} />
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
        setReferralEnabled(false);
        setReferralCandidates([]);
        setSelectedReferralId(undefined);
        setReferralSearchTerm('');
        if (referralSearchTimeoutRef.current !== undefined) {
          window.clearTimeout(referralSearchTimeoutRef.current);
          referralSearchTimeoutRef.current = undefined;
        }
        setReferralCommission(commissionUpperBound > 0 ? commissionUpperBound.toString() : '');
        setReferralCommissionError(null);
        setShouldPinReferral(true);
      }
    }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Request Reschedule</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 overflow-y-auto pr-1 max-h-[65vh]">
          <p className="text-sm text-muted-foreground">Propose a new time for this booking. Customers must approve your request.</p>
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
            <Label htmlFor="providerRescheduleReason">Reason *</Label>
            <Textarea
              id="providerRescheduleReason"
              placeholder="Explain why you need a new slot"
              value={rescheduleReason}
              onChange={(e) => setRescheduleReason(e.target.value)}
            />
          </div>

          <div className="rounded-lg border px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium">Add referral</p>
                <p className="text-xs text-muted-foreground">Recommend another provider for this booking.</p>
              </div>
              <Switch checked={referralEnabled} onCheckedChange={(checked) => setReferralEnabled(checked)} />
            </div>
          </div>

          {referralEnabled && (
            <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
              <div className="space-y-2">
                <Label htmlFor="referralSearch">Referral provider *</Label>
                <Input
                  id="referralSearch"
                  value={referralSearchTerm}
                  autoComplete="off"
                  onChange={(event) => {
                    const value = event.target.value;
                    setReferralSearchTerm(value);
                    if (!value.trim()) {
                      setSelectedReferralId(undefined);
                      return;
                    }
                    if (selectedReferralLabel && normalizeText(value) !== normalizeText(selectedReferralLabel)) {
                      setSelectedReferralId(undefined);
                    }
                  }}
                  onKeyDown={handleReferralSearchKeyDown}
                  placeholder={referralCandidatesLoading ? 'Searching providers…' : 'Type shop name'}
                />
                <p className="text-xs text-muted-foreground">Exact shop-name matches appear first, followed by the closest suggestions.</p>
              </div>

              <div className="rounded-md border bg-background">
                {referralCandidatesLoading ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Searching providers…</span>
                  </div>
                ) : referralSuggestions.length ? (
                  <div className="max-h-52 overflow-y-auto py-1">
                    {referralSuggestions.map((candidate) => {
                      const isSelected = selectedReferralId === candidate._id;
                      const isPinned = pinnedReferralIds.includes(candidate._id);
                      const label = candidate.shopName || candidate.name || 'Unnamed provider';
                      const ownerName = candidate.shopName && candidate.name && candidate.shopName !== candidate.name
                        ? candidate.name
                        : undefined;
                      return (
                        <div
                          key={candidate._id}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isSelected}
                          onClick={() => handleReferralCandidateSelect(candidate)}
                          onKeyDown={(event) => handleReferralSuggestionKeyDown(event, candidate)}
                          className={`group flex w-full flex-col gap-1 rounded-md px-3 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isSelected ? 'bg-primary/10 ring-1 ring-primary' : 'hover:bg-muted'}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-medium text-foreground">{label}</span>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void handleToggleCandidatePin(candidate);
                                }}
                                disabled={pinningReferralId === candidate._id}
                                aria-label={isPinned ? 'Unpin provider' : 'Pin provider'}
                              >
                                {pinningReferralId === candidate._id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : isPinned ? (
                                  <PinOff className="h-4 w-4" />
                                ) : (
                                  <Pin className="h-4 w-4" />
                                )}
                              </Button>
                              {isPinned && <Badge variant="outline" className="text-xs">Pinned</Badge>}
                              {isSelected && <Badge className="text-xs">Selected</Badge>}
                            </div>
                          </div>
                          {ownerName && (
                            <span className="text-xs text-muted-foreground">Owner: {ownerName}</span>
                          )}
                          {candidate.category && (
                            <span className="text-xs text-muted-foreground">Category: {candidate.category}</span>
                          )}
                          {typeof candidate.rating === 'number' && Number.isFinite(candidate.rating) && (
                            <span className="text-xs text-muted-foreground">Rating: {candidate.rating.toFixed(1)} / 5</span>
                          )}
                          {typeof candidate.referralSuccessRate === 'number' && Number.isFinite(candidate.referralSuccessRate) && (
                            <span className="text-xs text-muted-foreground">Referral success rate: {candidate.referralSuccessRate.toFixed(0)}%</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-4 text-center text-sm text-muted-foreground">
                    {referralSearchTerm.trim()
                      ? 'No providers match that shop name. Try adjusting your search.'
                      : 'Start typing a shop name to see matching providers.'}
                  </div>
                )}
              </div>

              {selectedReferral && (
                <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
                  <p className="text-sm font-semibold text-foreground">
                    {selectedReferral.name}
                    {selectedReferral.shopName ? ` – ${selectedReferral.shopName}` : ''}
                  </p>
                  <p>Category: {selectedReferral.category || 'Not specified'}</p>
                  {typeof selectedReferral.rating === 'number' && Number.isFinite(selectedReferral.rating) ? (
                    <p>Rating: {selectedReferral.rating.toFixed(1)} / 5</p>
                  ) : (
                    <p>Rating: Not rated yet</p>
                  )}
                  {selectedReferralPinned && (
                    <p className="mt-1 text-xs font-medium text-primary">This provider is already pinned.</p>
                  )}
                </div>
              )}

              {!selectedReferralPinned && selectedReferralId && (
                <div className="flex items-center justify-between rounded-md border px-3 py-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">Pin this provider?</p>
                    <p className="text-xs text-muted-foreground">Pinned providers show up first in future referrals.</p>
                  </div>
                  <Switch checked={shouldPinReferral} onCheckedChange={(checked) => setShouldPinReferral(checked)} />
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="referralCommission">Commission percent *</Label>
                <Input
                  id="referralCommission"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={commissionUpperBound}
                  step="0.5"
                  value={referralCommission}
                  onChange={(event) => {
                    const nextValue = event.target.value;
                    setReferralCommission(nextValue);
                    validateReferralCommission(nextValue);
                  }}
                  className={referralCommissionError ? 'border-destructive focus-visible:ring-destructive' : undefined}
                />
                <p className={`text-xs ${referralCommissionError ? 'text-destructive' : 'text-muted-foreground'}`}>
                  {referralCommissionError
                    ? referralCommissionError
                    : `Set the commission percentage you expect from this referral (max ${commissionUpperBound}%).`}
                </p>
              </div>
            </div>
          )}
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
            {rescheduleSubmitting ? 'Sending...' : 'Send Request'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report User for Cancellation</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>User: {bookingToReport?.user?.name}</Label>
          </div>
          <div>
            <Label htmlFor="reportReason">Reason *</Label>
            <Select value={reportReason} onValueChange={setReportReason}>
              <SelectTrigger id="reportReason">
                <SelectValue placeholder="Select reason" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Cancelled without valid reason">Cancelled without valid reason</SelectItem>
                <SelectItem value="Multiple cancellations">Multiple cancellations</SelectItem>
                <SelectItem value="Fake booking">Fake booking</SelectItem>
                <SelectItem value="Abusive behavior">Abusive behavior</SelectItem>
                <SelectItem value="Payment issues">Payment issues</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="reportDescription">Description *</Label>
            <Textarea
              id="reportDescription"
              placeholder="Provide details about the issue..."
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              rows={4}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Note: If a user receives 5 or more reports, their account will be automatically banned.
          </p>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { setReportDialogOpen(false); setBookingToReport(null); setReportReason(''); setReportDescription(''); }}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleReportSubmit}>
            Submit Report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog open={workDetailsOpen} onOpenChange={setWorkDetailsOpen}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Work Details</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="workDescription">Work Description *</Label>
            <Textarea
              id="workDescription"
              placeholder="Describe the work performed..."
              value={workDescription}
              onChange={(e) => setWorkDescription(e.target.value)}
              rows={4}
            />
          </div>
          <div>
            <Label>Items Used (Optional)</Label>
            <div className="space-y-2">
              {items.map((item, index) => (
                <div key={index} className="flex gap-2">
                  <Input
                    placeholder="Item name"
                    value={item.name}
                    onChange={(e) => updateItem(index, 'name', e.target.value)}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    placeholder="Cost"
                    value={item.cost}
                    onChange={(e) => updateItem(index, 'cost', e.target.value)}
                    className="w-32"
                  />
                  {items.length > 1 && (
                    <Button variant="ghost" size="icon" onClick={() => removeItem(index)}>
                      ×
                    </Button>
                  )}
                </div>
              ))}
              <Button variant="outline" size="sm" onClick={addItem}>
                + Add Item
              </Button>
            </div>
          </div>
          <div>
            <Label htmlFor="laborCost">Labor Cost (₹)</Label>
            <Input
              id="laborCost"
              type="number"
              placeholder="0"
              value={laborCost}
              onChange={(e) => setLaborCost(e.target.value)}
            />
          </div>
          <div className="p-3 bg-muted rounded-lg">
            <p className="text-sm font-medium">
              Total Cost: ₹{(items.reduce((sum, item) => sum + (parseFloat(item.cost) || 0), 0) + (parseFloat(laborCost) || 0)).toFixed(2)}
            </p>
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => { setWorkDetailsOpen(false); setWorkDescription(''); setLaborCost(''); setItems([{name: '', cost: ''}]); setBookingForWork(null); }}>
            Cancel
          </Button>
          <Button onClick={handleWorkDetailsSubmit}>
            Save Work Details
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </div>
  );
};
