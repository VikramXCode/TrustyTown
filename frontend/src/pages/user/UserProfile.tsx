import React, { useMemo, useRef, useState, useEffect } from 'react';
import api from '@/lib/api';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from '@/components/ui/table';
import {
  User as UserIcon,
  Mail,
  Phone,
  MapPin,
  Gift,
  Eye,
  EyeOff,
  Save,
  Edit2,
  X,
  Plus,
  Trash2,
  Settings,
  Shield,
  Calendar,
  CreditCard,
  History,
  MessageSquare,
  LifeBuoy,
  AlertTriangle,
  Upload,
} from 'lucide-react';
import { clearSession, getAccount, getToken, persistSession } from '@/lib/session';

// API handled via centralized api instance

// Types
type Gender = 'male' | 'female' | 'other' | 'unspecified';
type Language = 'English' | 'Tamil' | 'Hindi';
type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Wallet';

interface Address {
  _id?: string;
  label: string; // e.g., Home, Office
  street: string;
  city: string;
  state: string;
  pincode: string;
  isPrimary?: boolean;
}

interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  inApp: boolean;
}

interface PrivacySettings {
  allowProviderHistory: boolean; // Let providers view history
  showContactAfterBooking: boolean; // Show phone only after booking
  allowPromotionalMessages: boolean; // Allow Trusty Town promos
}

interface BookingStats {
  total: number;
  ongoing: number;
  completed: number;
  cancelled: number;
  avgRatingGiven?: number;
}

interface DeviceInfo {
  browser?: string;
  os?: string;
}

interface SupportTicket {
  _id: string;
  subject: string;
  description: string;
  category: string;
  status: 'open' | 'in-progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high';
  createdAt: string;
}

interface TransactionItem {
  _id: string;
  type: 'payment' | 'refund' | 'wallet-credit' | 'wallet-debit';
  amount: number;
  paymentMethod: PaymentMethod;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  transactionId: string;
  description?: string;
  createdAt: string;
}

interface ProfileResponse {
  userId: string;
  name: string;
  email: string;
  phone: string;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  profileImage?: string;
  gender?: Gender;
  dateOfBirth?: string; // ISO date
  addresses: Address[];
  notificationPreferences: NotificationPreferences;
  privacySettings: PrivacySettings;
  language: Language;
  preferredPaymentMethod?: PaymentMethod;
  walletBalance?: number;
  bookingStats?: BookingStats;
  deviceInfo?: DeviceInfo;
  accountCreatedAt?: string;
  lastLoginAt?: string;
  roles?: string[];
  reviewsGiven?: Array<{
    _id: string;
    providerName: string;
    category: string;
    rating: number;
    reviewText?: string;
    serviceDate: string;
    providerReply?: string;
    createdAt: string;
  }>;
}

const UserProfile: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // UI state
  const [activeTab, setActiveTab] = useState<
    'personal' | 'addresses' | 'settings' | 'history' | 'payments' | 'reviews' | 'support' | 'danger'
  >('personal');
  const [editing, setEditing] = useState(false);
  const leftColRef = useRef<HTMLDivElement | null>(null);
  const [leftHeight, setLeftHeight] = useState<number | undefined>(undefined);

  

  // Loading/Saving
  const [loading, setLoading] = useState(true);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Profile data
  const [profile, setProfile] = useState<ProfileResponse | null>(null);

  // Local editable fields for Personal Info
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<Gender>('unspecified');
  const [dob, setDob] = useState('');
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(null);
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);

  // Contact change verification feedback (disabled for now)

  // Addresses
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<Address | null>(null);

  // Keep right column height bounded by left column height; re-measure on resize/content changes
  useEffect(() => {
    const el = leftColRef.current;
    if (!el) return;
    const update = () => setLeftHeight(el.getBoundingClientRect().height);
    update();
    const ro = (window as any).ResizeObserver ? new ResizeObserver(update) : null;
    if (ro) ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [editing, profile, addresses.length]);

  // Settings
  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>({ email: true, sms: false, inApp: true });
  const [privacy, setPrivacy] = useState<PrivacySettings>({ allowProviderHistory: true, showContactAfterBooking: true, allowPromotionalMessages: true });
  const [language, setLanguage] = useState<Language>('English');
  const [preferredPaymentMethod, setPreferredPaymentMethod] = useState<PaymentMethod>('Cash');

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Payments
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [refunds, setRefunds] = useState<TransactionItem[]>([]);

  // Support
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [newTicket, setNewTicket] = useState({ subject: '', description: '', category: 'Other', priority: 'medium' as 'low' | 'medium' | 'high' });

  useEffect(() => {
    fetchProfile();
  }, []);

  const authHeaders = useMemo(() => ({}), []);

  const getUserId = () => {
    const user = getAccount('user') || {};
    return (user as any).userId || (user as any).id;
  };

  const fetchProfile = async () => {
    try {
      const response = await api.get('/api/profile');
      const raw = response.data?.data || response.data;
      const u = (raw as any).user || raw; // backend returns { user, stats }
      const s = (raw as any).stats || undefined;

      // Normalize shapes and casing
      const normalizedGender = (u.gender ? String(u.gender).toLowerCase() : 'unspecified') as Gender;
      const bookingStats = s
        ? {
            total: s.total ?? 0,
            ongoing: (s.pending ?? 0) + (s.confirmed ?? 0),
            completed: s.completed ?? 0,
            cancelled: s.cancelled ?? 0,
            avgRatingGiven: s.avgRatingGiven,
          }
        : undefined;

      const normalized: ProfileResponse = {
        userId: u._id || u.userId,
        name: u.name,
        email: u.email,
        phone: u.phone,
        emailVerified: u.emailVerified,
        phoneVerified: u.phoneVerified,
        profileImage: u.profileImage,
        gender: normalizedGender,
        dateOfBirth: u.dateOfBirth,
        addresses: u.addresses || [],
        notificationPreferences: u.notificationPreferences || { email: true, sms: true, inApp: true },
        privacySettings: u.privacySettings || { allowProviderHistory: true, showContactAfterBooking: true, allowPromotionalMessages: true },
        language: (u.language as Language) || 'English',
        preferredPaymentMethod: (u.preferredPaymentMethod as PaymentMethod) || 'Cash',
        walletBalance: u.walletBalance || 0,
        bookingStats,
        deviceInfo: u.deviceInfo || {},
        accountCreatedAt: u.createdAt || raw.accountCreatedAt,
        lastLoginAt: raw.lastLoginAt || (u.deviceInfo && u.deviceInfo.lastLogin),
      };

      setProfile(normalized);

      const existingAccount = getAccount('user') || {};
      const token = getToken('user') || getToken();
      if (token) {
        persistSession('user', { ...existingAccount, ...normalized }, token);
      }

      // Seed local state for UI
      setName(normalized.name || '');
      setEmail(normalized.email || '');
      setPhone(normalized.phone || '');
      setGender((normalized.gender as Gender) || 'unspecified');
      setDob(normalized.dateOfBirth ? String(normalized.dateOfBirth).substring(0, 10) : '');
      setAddresses(normalized.addresses || []);
      if (normalized.notificationPreferences) setNotificationPrefs(normalized.notificationPreferences);
      if (normalized.privacySettings) setPrivacy(normalized.privacySettings);
      setLanguage((normalized.language as Language) || 'English');
      setPreferredPaymentMethod((normalized.preferredPaymentMethod as PaymentMethod) || 'Cash');
      setWalletBalance(normalized.walletBalance || 0);
      // Fetch payments and support
      fetchPayments();
      fetchSupportTickets();
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to load profile', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const fetchPayments = async () => {
    try {
      const [txRes, rfRes, wbRes] = await Promise.all([
        api.get('/api/transactions', { params: { limit: 5 } }),
        api.get('/api/transactions/refunds'),
        api.get('/api/transactions/wallet'),
      ]);
      setTransactions(txRes.data?.data || txRes.data || []);
      setRefunds(rfRes.data?.data || rfRes.data || []);
      const wb = wbRes.data?.data?.walletBalance ?? wbRes.data?.walletBalance ?? 0;
      setWalletBalance(wb);
    } catch {
      // silent fail
    }
  };

  const fetchSupportTickets = async () => {
    try {
  const res = await api.get('/api/support');
      setTickets(res.data?.data || res.data || []);
    } catch {
      // ignore
    }
  };

  // Personal info save (including optional image)
  const savePersonalInfo = async () => {
    setSavingPersonal(true);
    try {
      // Save personal fields
      const formData = new FormData();
  formData.append('name', name);
  if (gender && gender !== 'unspecified') formData.append('gender', gender);
      if (dob) formData.append('dateOfBirth', dob);
      if (profileImageFile) formData.append('profileImage', profileImageFile);
      await api.put('/api/profile/personal', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      // If email/phone changed, update contact info (no verification flow for now)
      if (email !== profile?.email || phone !== profile?.phone) {
        await api.put('/api/profile/contact', { email, phone });
      }

      await fetchProfile();
      toast({ title: 'Profile updated successfully ✅' });
    } catch (error: any) {
      toast({ title: 'Error', description: error.response?.data?.message || 'Failed to update profile', variant: 'destructive' });
    } finally {
      setSavingPersonal(false);
    }
  };

  const onSelectProfileImage: React.ChangeEventHandler<HTMLInputElement> = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setProfileImagePreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  // Address CRUD
  const openAddAddress = () => {
    setEditingAddress({ label: '', street: '', city: '', state: '', pincode: '', isPrimary: addresses.length === 0 });
    setAddressModalOpen(true);
  };
  const openEditAddress = (addr: Address) => {
    setEditingAddress({ ...addr });
    setAddressModalOpen(true);
  };
  const saveAddress = async () => {
    if (!editingAddress) return;
    try {
      if (editingAddress._id) {
        await api.put(`/api/profile/addresses/${editingAddress._id}`, editingAddress);
      } else {
        await api.post('/api/profile/addresses', editingAddress);
      }
      setAddressModalOpen(false);
      setEditingAddress(null);
      fetchProfile();
      toast({ title: 'Address saved' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed to save address', variant: 'destructive' });
    }
  };
  const deleteAddress = async (id?: string) => {
    if (!id) return;
    try {
  await api.delete(`/api/profile/addresses/${id}`);
      fetchProfile();
      toast({ title: 'Address deleted' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed to delete address', variant: 'destructive' });
    }
  };

  // Settings save
  const saveSettings = async () => {
    setSavingSettings(true);
    try {
      await api.put(
        '/api/profile/settings',
        { notificationPreferences: notificationPrefs, privacySettings: privacy, language, preferredPaymentMethod }
      );
      await fetchProfile();
      toast({ title: 'Settings saved' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed to save settings', variant: 'destructive' });
    } finally {
      setSavingSettings(false);
    }
  };

  const changePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast({ title: 'Passwords do not match', variant: 'destructive' });
      return;
    }
    setChangingPassword(true);
    try {
  await api.put('/api/profile/password', { currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast({ title: 'Password changed successfully' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed to change password', variant: 'destructive' });
    } finally {
      setChangingPassword(false);
    }
  };

  // Support ticket
  const createTicket = async () => {
    try {
  await api.post('/api/support', newTicket);
      setSupportModalOpen(false);
      setNewTicket({ subject: '', description: '', category: 'Other', priority: 'medium' });
      fetchSupportTickets();
      toast({ title: 'Support ticket created' });
    } catch (e: any) {
      toast({ title: 'Error', description: e.response?.data?.message || 'Failed to create ticket', variant: 'destructive' });
    }
  };

  // Delete account
  const deleteAccount = async () => {
    setDeleting(true);
    try {
  await api.delete('/api/profile');
  toast({ title: 'Your Trusty Town account has been deleted successfully.' });
      clearSession('user');
      navigate('/auth');
    } catch (e: any) {
      toast({ title: 'Delete blocked', description: e.response?.data?.message || 'You have active bookings. Please cancel them before deleting your account.', variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
        <p className="mt-4 text-gray-600">Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <h1 className="text-3xl font-bold mb-6">My Profile</h1>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-start">
        {/* Left Column: Profile summary */}
        <div className="md:col-span-1 md:sticky md:top-16 self-start" ref={leftColRef}>
          <Card>
            <CardContent className="p-6 space-y-6 h-full flex flex-col">
              <div className="flex flex-col items-center text-center">
                <div className="relative">
                  <Avatar className="h-24 w-24">
                    {profile?.profileImage ? (
                      <AvatarImage src={profileImagePreview || profile.profileImage} alt={profile?.name} />
                    ) : (
                      <AvatarFallback className="bg-blue-600 text-white text-2xl">
                        {(name || profile?.name || '').split(' ').map((n) => n[0]).join('').toUpperCase()}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  {editing && (
                    <Button size="sm" variant="outline" className="absolute -bottom-2 -right-2 whitespace-nowrap" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="h-4 w-4 mr-1" /> Change
                    </Button>
                  )}
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={onSelectProfileImage} />
                </div>
                <div className="mt-3">
                  <p className="font-semibold text-lg">{name || profile?.name || 'N/A'}</p>
                  <p className="text-sm text-muted-foreground">{email || 'N/A'}</p>
                </div>
              </div>

              {/* Profile Sidebar Navigation */}
              <div className="space-y-2 mt-4">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Navigation</p>
                <Button
                  size="sm"
                  variant={activeTab === 'personal' ? 'secondary' : 'ghost'}
                  className="w-full justify-start overflow-hidden"
                  onClick={() => setActiveTab('personal')}
                >
                  <UserIcon className="h-4 w-4 mr-2 shrink-0" />
                  <span className="truncate">Personal Info</span>
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'settings' ? 'secondary' : 'ghost'}
                  className="w-full justify-start overflow-hidden"
                  onClick={() => setActiveTab('settings')}
                >
                  <Settings className="h-4 w-4 mr-2 shrink-0" />
                  <span className="truncate">Settings</span>
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'history' ? 'secondary' : 'ghost'}
                  className="w-full justify-start overflow-hidden"
                  onClick={() => setActiveTab('history')}
                >
                  <History className="h-4 w-4 mr-2 shrink-0" />
                  <span className="truncate">Service History</span>
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'payments' ? 'secondary' : 'ghost'}
                  className="w-full justify-start overflow-hidden"
                  onClick={() => setActiveTab('payments')}
                >
                  <CreditCard className="h-4 w-4 mr-2 shrink-0" />
                  <span className="truncate">Payments & Wallet</span>
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'reviews' ? 'secondary' : 'ghost'}
                  className="w-full justify-start overflow-hidden"
                  onClick={() => setActiveTab('reviews')}
                >
                  <MessageSquare className="h-4 w-4 mr-2 shrink-0" />
                  <span className="truncate">Reviews & Feedback</span>
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'support' ? 'secondary' : 'ghost'}
                  className="w-full justify-start overflow-hidden"
                  onClick={() => setActiveTab('support')}
                >
                  <LifeBuoy className="h-4 w-4 mr-2 shrink-0" />
                  <span className="truncate">Support</span>
                </Button>
                <Button
                  size="sm"
                  variant={activeTab === 'danger' ? 'destructive' : 'ghost'}
                  className="w-full justify-start overflow-hidden"
                  onClick={() => setActiveTab('danger')}
                >
                  <AlertTriangle className="h-4 w-4 mr-2 shrink-0" />
                  <span className="truncate">Danger Zone</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Scrollable content area */}
        <div className="md:col-span-3">
          <Card className="flex flex-col overflow-hidden" style={{ maxHeight: leftHeight ? leftHeight : undefined }}>
            <CardContent className="space-y-6 overflow-y-auto pr-1 pt-6 md:pt-8">
          {activeTab === 'personal' && (
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Personal Information</h2>
                  {!editing ? (
                    <Button onClick={() => setEditing(true)}>Edit Profile</Button>
                  ) : (
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={() => { setEditing(false); fetchProfile(); }}>Cancel</Button>
                      <Button onClick={async () => { await savePersonalInfo(); setEditing(false); }} disabled={savingPersonal}>{savingPersonal ? 'Saving…' : 'Save'}</Button>
                    </div>
                  )}
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="name">Full Name</Label>
                    {editing ? (
                      <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
                    ) : (
                      <p className="mt-1 text-sm text-foreground">{name || profile?.name || 'N/A'}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="gender">Gender</Label>
                    {editing ? (
                      <Select value={gender} onValueChange={(v) => setGender(v as Gender)}>
                        <SelectTrigger id="gender"><SelectValue placeholder="Select gender" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unspecified">Prefer not to say</SelectItem>
                          <SelectItem value="male">Male</SelectItem>
                          <SelectItem value="female">Female</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    ) : (
                      <p className="mt-1 text-sm text-foreground capitalize">{gender && gender !== 'unspecified' ? gender : 'N/A'}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="dob">Date of Birth</Label>
                    {editing ? (
                      <Input id="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
                    ) : (
                      <p className="mt-1 text-sm text-foreground">{dob ? new Date(dob).toLocaleDateString() : 'N/A'}</p>
                    )}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="email">Email</Label>
                    {editing ? (
                      <Input id="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                    ) : (
                      <p className="mt-1 text-sm text-foreground">{email || 'N/A'}</p>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="phone">Mobile Number</Label>
                    {editing ? (
                      <Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                    ) : (
                      <p className="mt-1 text-sm text-foreground">{phone || 'N/A'}</p>
                    )}
                  </div>
                </div>

                {/* Addresses inside Personal */}
                <div className="pt-4 border-t">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><MapPin className="h-5 w-5" /> Addresses</h3>
                  <div className="flex justify-between items-center mb-2">
                    <p className="text-sm text-muted-foreground">Primary address is used for bookings.</p>
                    {editing && <Button size="sm" onClick={openAddAddress}><Plus className="h-4 w-4 mr-2" /> Add Address</Button>}
                  </div>
                  <div className="space-y-3">
                    {addresses.map((addr) => (
                      <div key={addr._id || addr.label + addr.pincode} className="border rounded-lg p-4 flex items-start justify-between">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{addr.label}</span>
                            {addr.isPrimary ? <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">Primary</span> : null}
                          </div>
                          <p className="text-sm text-muted-foreground">{addr.street}, {addr.city}, {addr.state} - {addr.pincode}</p>
                        </div>
                        {editing && (
                          <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => openEditAddress(addr)}>Edit</Button>
                            <Button variant="outline" size="sm" onClick={() => deleteAddress(addr._id)}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        )}
                      </div>
                    ))}
                    {addresses.length === 0 && <p className="text-sm text-muted-foreground">No addresses yet.</p>}
                  </div>
                </div>

                {editing && (
                  <p className="text-xs text-muted-foreground">Profile photo changes will preview before save.</p>
                )}

                {!editing && (
                  <p className="text-xs text-muted-foreground">Tap Edit Profile to update your personal information.</p>
                )}
            </div>
          )}

          {activeTab === 'addresses' && (
            <div>
              <h3 className="font-semibold mb-4 flex items-center gap-2"><MapPin className="h-5 w-5" /> Address Management</h3>
                <div className="flex justify-between items-center mb-4">
                  <p className="text-sm text-muted-foreground">Primary address is required for bookings.</p>
                  <Button onClick={openAddAddress}><Plus className="h-4 w-4 mr-2" /> Add Address</Button>
                </div>
                <div className="space-y-3">
                  {addresses.map((addr) => (
                    <div key={addr._id || addr.label + addr.pincode} className="border rounded-lg p-4 flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{addr.label}</span>
                          {addr.isPrimary ? <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">Primary</span> : null}
                        </div>
                        <p className="text-sm text-muted-foreground">{addr.street}, {addr.city}, {addr.state} - {addr.pincode}</p>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => openEditAddress(addr)}>Edit</Button>
                        <Button variant="outline" size="sm" onClick={() => deleteAddress(addr._id)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  ))}
                  {addresses.length === 0 && <p className="text-sm text-muted-foreground">No addresses yet.</p>}
                </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h3 className="font-semibold flex items-center gap-2"><Shield className="h-4 w-4" /> Privacy</h3>
                    <div className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <p className="font-medium">Allow providers to view previous services</p>
                        <p className="text-xs text-muted-foreground">Helps providers tailor better service</p>
                      </div>
                      <Switch checked={privacy.allowProviderHistory} onCheckedChange={(v) => setPrivacy((p) => ({ ...p, allowProviderHistory: v }))} />
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <p className="font-medium">Show contact number only after booking</p>
                        <p className="text-xs text-muted-foreground">Protect your privacy from unsolicited calls</p>
                      </div>
                      <Switch checked={privacy.showContactAfterBooking} onCheckedChange={(v) => setPrivacy((p) => ({ ...p, showContactAfterBooking: v }))} />
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <p className="font-medium">Allow Trusty Town promotional messages</p>
                        <p className="text-xs text-muted-foreground">Get offers and updates</p>
                      </div>
                      <Switch checked={privacy.allowPromotionalMessages} onCheckedChange={(v) => setPrivacy((p) => ({ ...p, allowPromotionalMessages: v }))} />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h3 className="font-semibold">Notifications</h3>
                    <div className="flex items-center justify-between p-3 border rounded">
                      <span>Email notifications</span>
                      <Switch checked={notificationPrefs.email} onCheckedChange={(v) => setNotificationPrefs((n) => ({ ...n, email: v }))} />
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded">
                      <span>SMS notifications</span>
                      <Switch checked={notificationPrefs.sms} onCheckedChange={(v) => setNotificationPrefs((n) => ({ ...n, sms: v }))} />
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded">
                      <span>In-app notifications</span>
                      <Switch checked={notificationPrefs.inApp} onCheckedChange={(v) => setNotificationPrefs((n) => ({ ...n, inApp: v }))} />
                    </div>
                    <div>
                      <Label>Language</Label>
                      <Select value={language} onValueChange={(v) => setLanguage(v as Language)}>
                        <SelectTrigger className="mt-1"><SelectValue placeholder="Select language" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="English">English</SelectItem>
                          <SelectItem value="Tamil">Tamil</SelectItem>
                          <SelectItem value="Hindi">Hindi</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold mb-1">Preferred Payment Method</h3>
                  <p className="text-xs text-muted-foreground mb-3">Will be added soon</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {(['Cash', 'UPI', 'Card', 'Wallet'] as PaymentMethod[]).map((m) => (
                      <Button key={m} variant="outline" disabled>
                        {m}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3">
                  <Button variant="outline" onClick={() => fetchProfile()}>Reset</Button>
                  <Button onClick={saveSettings} disabled={savingSettings}>{savingSettings ? 'Saving…' : 'Save Settings'}</Button>
                </div>

                {/* Switch to Provider (only if same email is provider) */}
                {(() => {
                  const storedUser = (getAccount('user') || {}) as any;
                  const providerAccount = getAccount('provider') as any;
                  const sameEmail = Boolean(
                    storedUser?.email &&
                    providerAccount?.email &&
                    storedUser.email.toLowerCase() === providerAccount.email.toLowerCase()
                  );
                  const canSwitch = Boolean(
                    sameEmail &&
                    providerAccount &&
                    ((storedUser?.hasBothAccounts === true) || (Array.isArray(storedUser?.roles) && storedUser.roles.includes('provider')))
                  );
                  return canSwitch ? (
                    <div className="pt-6 border-t">
                      <h3 className="font-semibold mb-2">Switch to Provider</h3>
                      <p className="text-sm text-muted-foreground mb-3">Your email is also registered as a provider. You can switch to provider dashboard.</p>
                      <Button variant="secondary" onClick={() => navigate('/provider/dashboard')}>Go to Provider</Button>
                    </div>
                  ) : null;
                })()}

                <div className="pt-6 border-t">
                  <h3 className="font-semibold mb-3">Change Password</h3>
                  <div className="grid md:grid-cols-3 gap-3">
                    <div>
                      <Label htmlFor="current">Current Password</Label>
                      <Input id="current" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="new">New Password</Label>
                      <Input id="new" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="confirm">Confirm New Password</Label>
                      <Input id="confirm" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                    </div>
                  </div>
                  <div className="flex justify-end mt-3">
                    <Button onClick={changePassword} disabled={changingPassword}>{changingPassword ? 'Changing…' : 'Change Password'}</Button>
                  </div>
                </div>
            </div>
          )}

          {activeTab === 'history' && (
            <div>
                <h3 className="font-semibold mb-4 flex items-center gap-2"><History className="h-5 w-5" /> Service History Overview</h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div className="p-4 border rounded">
                    <p className="text-xs text-muted-foreground">Total Bookings</p>
                    <p className="text-2xl font-bold">{profile?.bookingStats?.total ?? 0}</p>
                  </div>
                  <div className="p-4 border rounded">
                    <p className="text-xs text-muted-foreground">Ongoing</p>
                    <p className="text-2xl font-bold">{profile?.bookingStats?.ongoing ?? 0}</p>
                  </div>
                  <div className="p-4 border rounded">
                    <p className="text-xs text-muted-foreground">Completed</p>
                    <p className="text-2xl font-bold">{profile?.bookingStats?.completed ?? 0}</p>
                  </div>
                  <div className="p-4 border rounded">
                    <p className="text-xs text-muted-foreground">Cancelled</p>
                    <p className="text-2xl font-bold">{profile?.bookingStats?.cancelled ?? 0}</p>
                  </div>
                  <div className="p-4 border rounded">
                    <p className="text-xs text-muted-foreground">Avg Rating Given</p>
                    <p className="text-2xl font-bold">{profile?.bookingStats?.avgRatingGiven ?? 0}</p>
                  </div>
                </div>
                <div className="flex justify-end mt-4">
                  <Button onClick={() => navigate('/user/bookings')}>View Full History</Button>
                </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="space-y-4">
              <h3 className="font-semibold">Payments & Wallet</h3>
              <div className="rounded-lg border border-dashed bg-muted/40 p-6 text-center">
                <p className="text-sm text-muted-foreground">Payments & wallet will be added soon.</p>
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div>
                <h3 className="font-semibold mb-2 flex items-center gap-2"><MessageSquare className="h-5 w-5" /> Reviews & Feedback</h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Provider</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Rating</TableHead>
                      <TableHead>Review</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {profile?.reviewsGiven?.map((r) => (
                      <TableRow key={r._id}>
                        <TableCell>{r.providerName}</TableCell>
                        <TableCell>{r.category}</TableCell>
                        <TableCell>{'★'.repeat(r.rating)}</TableCell>
                        <TableCell className="max-w-[300px] truncate" title={r.reviewText}>{r.reviewText || '-'}</TableCell>
                        <TableCell>{new Date(r.serviceDate).toLocaleDateString()}</TableCell>
                      </TableRow>
                    ))}
                    {(!profile?.reviewsGiven || profile.reviewsGiven.length === 0) && (
                      <TableRow><TableCell colSpan={5} className="text-muted-foreground">No reviews yet.</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
            </div>
          )}

          {activeTab === 'support' && (
            <div className="space-y-6">
              {/* Hero / Header */}
              <div className="rounded-lg border bg-gradient-to-r from-blue-50 to-indigo-50 p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-semibold flex items-center gap-2">
                      <LifeBuoy className="h-5 w-5 text-blue-600" /> Help & Support
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">We’re here to help with bookings, payments, account and technical issues.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <a href="mailto:support@trustytown.site"><Button size="sm">Email Support</Button></a>
                      <a href="#"><Button size="sm" variant="outline">WhatsApp</Button></a>
                      <a href="#"><Button size="sm" variant="ghost">Documentation</Button></a>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex items-center gap-2 text-xs text-green-700 bg-green-100 px-2 py-1 rounded">
                      <span className="h-2 w-2 rounded-full bg-green-600"></span>
                      All systems operational
                    </span>
                  </div>
                </div>
              </div>

              {/* Account facts */}
              <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-4 border rounded">
                  <p className="text-xs text-muted-foreground">User ID</p>
                  <p className="font-semibold">{profile?.userId || (profile as any)?._id || 'N/A'}</p>
                </div>
                <div className="p-4 border rounded">
                  <p className="text-xs text-muted-foreground">Account Created</p>
                  <p className="font-semibold">{profile?.accountCreatedAt ? new Date(profile.accountCreatedAt).toLocaleString() : 'N/A'}</p>
                </div>
                <div className="p-4 border rounded">
                  <p className="text-xs text-muted-foreground">Last Login</p>
                  <p className="font-semibold">{profile?.lastLoginAt ? new Date(profile.lastLoginAt).toLocaleString() : 'N/A'}</p>
                </div>
                <div className="p-4 border rounded">
                  <p className="text-xs text-muted-foreground">Registered Email</p>
                  <p className="font-semibold">{profile?.email || 'N/A'}</p>
                </div>
              </div>

              {/* Categories */}
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-5 rounded border bg-card">
                  <div className="flex items-center gap-2 mb-1"><Calendar className="h-4 w-4" /><h4 className="font-semibold">Bookings & Scheduling</h4></div>
                  <p className="text-sm text-muted-foreground">Create, reschedule or cancel bookings and learn how provider assignments work.</p>
                </div>
                <div className="p-5 rounded border bg-card">
                  <div className="flex items-center gap-2 mb-1"><CreditCard className="h-4 w-4" /><h4 className="font-semibold">Payments & Refunds</h4></div>
                  <p className="text-sm text-muted-foreground">Understand payment methods, wallet, invoice receipts and refund timelines.</p>
                </div>
                <div className="p-5 rounded border bg-card">
                  <div className="flex items-center gap-2 mb-1"><Shield className="h-4 w-4" /><h4 className="font-semibold">Account & Privacy</h4></div>
                  <p className="text-sm text-muted-foreground">Manage your profile, contact verification, data access and privacy controls.</p>
                </div>
                <div className="p-5 rounded border bg-card">
                  <div className="flex items-center gap-2 mb-1"><LifeBuoy className="h-4 w-4" /><h4 className="font-semibold">Technical Issues</h4></div>
                  <p className="text-sm text-muted-foreground">Troubleshoot login, app performance and notifications.</p>
                </div>
              </div>

              {/* FAQ */}
              <div className="rounded-lg border">
                <div className="px-4 py-3 border-b"><h4 className="font-semibold">Frequently asked questions</h4></div>
                <div className="p-2">
                  <Accordion type="single" collapsible className="w-full">
                    <AccordionItem value="faq-1">
                      <AccordionTrigger>How do I cancel or reschedule a booking?</AccordionTrigger>
                      <AccordionContent>
                        Open My Bookings, select the booking and choose Cancel or Reschedule. Cancellation and reschedule windows depend on provider policy.
                      </AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="faq-2">
                      <AccordionTrigger>When will I receive my refund?</AccordionTrigger>
                      <AccordionContent>
                        Refunds are initiated immediately after cancellation and usually reflect within 5–7 business days, depending on your bank or UPI provider.
                      </AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="faq-3">
                      <AccordionTrigger>How do I change my phone number or email?</AccordionTrigger>
                      <AccordionContent>
                        Go to Profile → Personal, click Edit Profile and update your contact details. You’ll be asked to verify the new contact.
                      </AccordionContent>
                    </AccordionItem>
                    <AccordionItem value="faq-4">
                      <AccordionTrigger>The app isn’t loading or notifications aren’t arriving</AccordionTrigger>
                      <AccordionContent>
                        Try clearing cache, updating to the latest version and ensuring notification permissions are enabled. If the issue persists, contact support.
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              </div>

              {/* Contact CTA */}
              <div className="rounded-lg border p-5 bg-card">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h4 className="font-semibold">Still need help?</h4>
                    <p className="text-sm text-muted-foreground">Email support@trustytown.site or message us on WhatsApp. Hours: 9:00 AM – 8:00 PM IST, Mon–Sat.</p>
                  </div>
                  <div className="flex gap-2">
                    <a href="mailto:support@trustytown.site"><Button>Email Support</Button></a>
                    <a href="#"><Button variant="outline">WhatsApp</Button></a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'danger' && (
            <div className="space-y-4">
                <h3 className="font-semibold mb-2 text-red-600 flex items-center gap-2"><AlertTriangle className="h-5 w-5" /> Delete Account</h3>
                <p className="text-sm text-muted-foreground">Before deletion, we will check for any active bookings. If found, deletion will be blocked.</p>
                <div className="flex justify-end">
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant="destructive">Delete My Account</Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Confirm Deletion</DialogTitle>
                      </DialogHeader>
                      <p>Are you sure you want to delete your account? This action cannot be easily undone.</p>
                      <DialogFooter>
                        <Button variant="outline">Cancel</Button>
                        <Button variant="destructive" onClick={deleteAccount} disabled={deleting}>{deleting ? 'Deleting…' : 'Yes, delete'}</Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
            </div>
          )}

          {/* Removed bottom switch to provider as per requirement */}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Address Dialog */}
      <Dialog open={addressModalOpen} onOpenChange={setAddressModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingAddress?.
              _id ? 'Edit Address' : 'Add Address'}</DialogTitle>
          </DialogHeader>
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <Label>Label</Label>
              <Input value={editingAddress?.label || ''} onChange={(e) => setEditingAddress((s) => ({ ...(s as Address), label: e.target.value }))} />
            </div>
            <div>
              <Label>City</Label>
              <Input value={editingAddress?.city || ''} onChange={(e) => setEditingAddress((s) => ({ ...(s as Address), city: e.target.value }))} />
            </div>
            <div className="md:col-span-2">
              <Label>Street</Label>
              <Input value={editingAddress?.street || ''} onChange={(e) => setEditingAddress((s) => ({ ...(s as Address), street: e.target.value }))} />
            </div>
            <div>
              <Label>State</Label>
              <Input value={editingAddress?.state || ''} onChange={(e) => setEditingAddress((s) => ({ ...(s as Address), state: e.target.value }))} />
            </div>
            <div>
              <Label>Pincode</Label>
              <Input value={editingAddress?.pincode || ''} onChange={(e) => setEditingAddress((s) => ({ ...(s as Address), pincode: e.target.value }))} />
            </div>
            <div className="md:col-span-2 flex items-center justify-between border rounded p-2">
              <span>Set as Primary</span>
              <Switch checked={!!editingAddress?.isPrimary} onCheckedChange={(v) => setEditingAddress((s) => ({ ...(s as Address), isPrimary: v }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddressModalOpen(false)}>Cancel</Button>
            <Button onClick={saveAddress}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default UserProfile;
