import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
type ServiceCategory = string;
import { toast } from 'sonner';
import { ArrowLeft, Eye, EyeOff, Loader2 } from 'lucide-react';
import api from '@/lib/api';
import { persistSession } from '@/lib/session';
import type { SessionRole } from '@/lib/session';

// Categories are fetched from backend and merged with this curated fallback list

const OTHER_CATEGORY_VALUE = 'Other (specify)';
const DEFAULT_PROVIDER_CATEGORIES: ServiceCategory[] = [
  'Plumber',
  'Electrician',
  'Carpenter',
  'Painter',
  'House Cleaning',
  'AC Technician',
  'Appliance Repair',
  'Pest Control',
  'Gardener',
  'Driver',
  'Mechanic',
  'IT Support',
  'Home Tutor',
  'Beautician',
  'Massage Therapist',
  'Security Guard',
  'Laundry Service',
  'Packers & Movers',
  'Interior Designer',
  'Event Planner',
  OTHER_CATEGORY_VALUE,
];

interface AuthProps {
  onLogin: (user: any) => void;
}

export const Auth = ({ onLogin }: AuthProps) => {
  const navigate = useNavigate();
  
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showRoleSelection, setShowRoleSelection] = useState(false);
  const [accountRoles, setAccountRoles] = useState({ hasUserAccount: false, hasProviderAccount: false });
  
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showSignupPassword, setShowSignupPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [userType, setUserType] = useState<'user' | 'provider'>('user');
  const [category, setCategory] = useState<ServiceCategory>(DEFAULT_PROVIDER_CATEGORIES[0]);
  const [shopName, setShopName] = useState('');
  const [address, setAddress] = useState('');
  const [categories, setCategories] = useState<ServiceCategory[]>(DEFAULT_PROVIDER_CATEGORIES);
  const [customCategory, setCustomCategory] = useState('');

  // Load service categories
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api.get('/api/services/categories');
        const list = (res.data?.data || []).map((c: any) => c.name).filter(Boolean);
        if (!cancelled) {
          const merged = Array.from(new Set([...list, ...DEFAULT_PROVIDER_CATEGORIES]));
          setCategories(merged);
          setCategory((prev) => (prev && merged.includes(prev) ? prev : merged[0]));
        }
      } catch {
        if (!cancelled) {
          setCategories(DEFAULT_PROVIDER_CATEGORIES);
          setCategory((prev) => (prev && DEFAULT_PROVIDER_CATEGORIES.includes(prev) ? prev : DEFAULT_PROVIDER_CATEGORIES[0]));
        }
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  // Validation functions
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePhone = (phone: string): boolean => {
    const phoneRegex = /^[6-9]\d{9}$/; // Indian phone number format
    return phoneRegex.test(phone);
  };

  const handleCheckAccounts = async () => {
    if (!loginEmail) {
      toast.error('Please enter your email');
      return;
    }

    if (!validateEmail(loginEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.post('/api/auth/check-accounts', { email: loginEmail });
      const { hasUserAccount, hasProviderAccount } = response.data.data;
      
      setAccountRoles({ hasUserAccount, hasProviderAccount });

      if (hasUserAccount && hasProviderAccount) {
        setShowRoleSelection(true);
      } else if (hasUserAccount || hasProviderAccount) {
        const role = hasUserAccount ? 'user' : 'provider';
        await handleLogin(role);
      } else {
        toast.error('No account found with this email');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error checking accounts');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async (selectedRole?: 'user' | 'provider') => {
    if (!loginEmail || !loginPassword) {
      toast.error('Please fill in all fields');
      return;
    }

    setIsLoading(true);
    try {
      const response = await api.post('/api/auth/login', {
        email: loginEmail,
        password: loginPassword,
        role: selectedRole,
      });

      const { user, token } = response.data.data;
      const normalizedRole = ((user.role === 'subadmin' ? 'admin' : user.role) ?? selectedRole ?? 'user') as SessionRole;
      const enrichedUser = {
        ...user,
        hasBothAccounts: accountRoles.hasUserAccount && accountRoles.hasProviderAccount,
      };

      persistSession(normalizedRole, enrichedUser, token);
      
      onLogin(enrichedUser);
      toast.success(`Welcome back, ${user.name}!`);
      if (user.role === 'admin' || user.role === 'subadmin') {
        navigate('/admin');
      } else if (user.role === 'provider') {
        navigate('/provider/dashboard');
      } else if (user.role === 'user') {
        navigate('/user/browse');
      } else {
        navigate('/');
      }
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Login failed');
      setShowRoleSelection(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async () => {
    if (!signupName || !signupEmail || !signupPhone || !signupPassword) {
      toast.error('Please fill in all fields');
      return;
    }

    if (!validateEmail(signupEmail)) {
      toast.error('Please enter a valid email address');
      return;
    }

    if (!validatePhone(signupPhone)) {
      toast.error('Please enter a valid 10-digit Indian phone number');
      return;
    }

    if (signupPassword !== confirmPassword) {
      toast.error('Passwords do not match!');
      return;
    }

    if (signupPassword.length < 6) {
      toast.error('Password must be at least 6 characters!');
      return;
    }

    let finalCategory = '';

    if (userType === 'provider') {
      const trimmedCustom = customCategory.trim();
      finalCategory = category === OTHER_CATEGORY_VALUE ? trimmedCustom : category;

      if (!finalCategory) {
        toast.error('Please select or enter a service category');
        return;
      }
    }

    setIsLoading(true);
    try {
      const signupData: any = {
        name: signupName,
        email: signupEmail,
        phone: signupPhone,
        password: signupPassword,
        role: userType,
      };

      if (userType === 'provider') {
        signupData.category = finalCategory;
        signupData.shopName = shopName;
        signupData.address = address;
      }

      await api.post('/api/auth/register', signupData);
      
      toast.success('Account created successfully! Please login.');
      
      setSignupName('');
      setSignupEmail('');
      setSignupPhone('');
      setSignupPassword('');
      setConfirmPassword('');
      setShopName('');
      setAddress('');
      setCustomCategory('');
      
      setLoginEmail(signupEmail);
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Signup failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center bg-gradient-to-br from-primary/10 via-secondary/5 to-background p-4">
      <button
        type="button"
        onClick={() => navigate('/')}
        className="absolute left-4 top-4 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to home
      </button>
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-1">
          <CardTitle className="text-3xl text-center bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            Trusty Town
          </CardTitle>
          <CardDescription className="text-center">
            Your local service finder platform
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Login</TabsTrigger>
              <TabsTrigger value="signup">Sign Up</TabsTrigger>
            </TabsList>

            <TabsContent value="login" className="space-y-4">
              {!showRoleSelection ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input 
                      id="email" 
                      type="email" 
                      placeholder="name@example.com"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleCheckAccounts()}
                      className={loginEmail && !validateEmail(loginEmail) ? 'border-red-500' : ''}
                    />
                    {loginEmail && !validateEmail(loginEmail) && (
                      <p className="text-xs text-red-500">Please enter a valid email address</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Input 
                        id="password" 
                        type={showLoginPassword ? "text" : "password"}
                        className="pr-10"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleCheckAccounts()}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                      >
                        {showLoginPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>
                  <Button 
                    className="w-full" 
                    onClick={handleCheckAccounts}
                    disabled={isLoading}
                  >
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Sign In
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="text-center space-y-2">
                    <h3 className="text-lg font-semibold">Choose Account Type</h3>
                    <p className="text-sm text-muted-foreground">You have multiple accounts with this email</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    {accountRoles.hasUserAccount && (
                      <Button
                        variant="outline"
                        className="h-20 flex flex-col"
                        onClick={() => handleLogin('user')}
                        disabled={isLoading}
                      >
                        {isLoading && <Loader2 className="h-4 w-4 animate-spin mb-2" />}
                        <span className="font-semibold">User</span>
                        <span className="text-xs text-muted-foreground">Find services</span>
                      </Button>
                    )}
                    {accountRoles.hasProviderAccount && (
                      <Button
                        variant="outline"
                        className="h-20 flex flex-col"
                        onClick={() => handleLogin('provider')}
                        disabled={isLoading}
                      >
                        {isLoading && <Loader2 className="h-4 w-4 animate-spin mb-2" />}
                        <span className="font-semibold">Provider</span>
                        <span className="text-xs text-muted-foreground">Offer services</span>
                      </Button>
                    )}
                  </div>
                  
                  <Button 
                    variant="ghost" 
                    className="w-full" 
                    onClick={() => {
                      setShowRoleSelection(false);
                      setLoginPassword('');
                    }}
                  >
                    Back
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="signup" className="space-y-4">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input 
                    id="name" 
                    placeholder="Your name"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input 
                    id="signup-email" 
                    type="email" 
                    placeholder="name@example.com"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    className={signupEmail && !validateEmail(signupEmail) ? 'border-red-500' : ''}
                  />
                  {signupEmail && !validateEmail(signupEmail) && (
                    <p className="text-xs text-red-500">Please enter a valid email address</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input 
                    id="phone" 
                    type="tel" 
                    placeholder="9876543210"
                    value={signupPhone}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 10);
                      setSignupPhone(value);
                    }}
                    maxLength={10}
                    className={signupPhone && !validatePhone(signupPhone) ? 'border-red-500' : ''}
                  />
                  {signupPhone && !validatePhone(signupPhone) && (
                    <p className="text-xs text-red-500">Enter a valid 10-digit phone number starting with 6-9</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <div className="relative">
                    <Input 
                      id="signup-password" 
                      type={showSignupPassword ? "text" : "password"}
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      className="pr-10"
                      placeholder="Minimum 6 characters"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      onClick={() => setShowSignupPassword(!showSignupPassword)}
                    >
                      {showSignupPassword ? (
                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Eye className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm Password</Label>
                  <div className="relative">
                    <Input 
                      id="confirm-password" 
                      type={showConfirmPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pr-10"
                      placeholder="Re-enter your password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Eye className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <Label className="text-base">Account Type</Label>
                  <RadioGroup value={userType} onValueChange={(v) => setUserType(v as any)} className="grid grid-cols-2 gap-4">
                    <Label
                      htmlFor="user"
                      className={`flex flex-col items-center justify-center rounded-lg border-2 p-4 cursor-pointer transition-all ${
                        userType === 'user' ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'
                      }`}
                    >
                      <RadioGroupItem value="user" id="user" className="sr-only" />
                      <span className="text-sm font-medium">I need services</span>
                    </Label>
                    <Label
                      htmlFor="provider"
                      className={`flex flex-col items-center justify-center rounded-lg border-2 p-4 cursor-pointer transition-all ${
                        userType === 'provider' ? 'border-primary bg-primary/5' : 'border-muted hover:border-primary/50'
                      }`}
                    >
                      <RadioGroupItem value="provider" id="provider" className="sr-only" />
                      <span className="text-sm font-medium">I provide services</span>
                    </Label>
                  </RadioGroup>
                </div>

                {userType === 'provider' && (
                  <>
                    <div className="space-y-2">
                      <Label>Service Category</Label>
                      <Select
                        value={category}
                        onValueChange={(value) => {
                          setCategory(value as ServiceCategory);
                          if (value !== OTHER_CATEGORY_VALUE) {
                            setCustomCategory('');
                          }
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select a service category" />
                        </SelectTrigger>
                        <SelectContent>
                          {categories.map((cat) => (
                            <SelectItem key={cat} value={cat}>
                              {cat}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    {category === OTHER_CATEGORY_VALUE && (
                      <div className="space-y-2">
                        <Label htmlFor="customCategory">Custom Service Category</Label>
                        <Input
                          id="customCategory"
                          placeholder="Describe your service"
                          value={customCategory}
                          onChange={(e) => setCustomCategory(e.target.value)}
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="shopName">Shop Name (Optional)</Label>
                      <Input 
                        id="shopName" 
                        placeholder="Your business name"
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="address">Address (Optional)</Label>
                      <Input 
                        id="address" 
                        placeholder="Your service area"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </div>
                  </>
                )}

                <Button 
                  className="w-full" 
                  onClick={handleSignup}
                  disabled={isLoading}
                >
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Account
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};
