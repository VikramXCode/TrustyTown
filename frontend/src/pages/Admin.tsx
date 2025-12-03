import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Users, Briefcase, TrendingUp, Award, CheckCircle, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import api from '@/lib/api';
import { clearSession, getAccount } from '@/lib/session';
import { toast } from 'sonner';

export const Admin = () => {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<{
    users: number;
    providers: number;
    bookings: number;
    pendingBookings: number;
    completedBookings: number;
  } | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [providers, setProviders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [subAdmins, setSubAdmins] = useState<any[]>([]);
  const [subAdminsLoading, setSubAdminsLoading] = useState(false);
  const [newSubAdmin, setNewSubAdmin] = useState({ name: '', email: '', phone: '', password: '' });
  const [creatingSubAdmin, setCreatingSubAdmin] = useState(false);
  const [updatingSubAdminId, setUpdatingSubAdminId] = useState<string | null>(null);
  const [userBanLoadingId, setUserBanLoadingId] = useState<string | null>(null);
  const [providerBanLoadingId, setProviderBanLoadingId] = useState<string | null>(null);

  const adminAccount = useMemo(() => getAccount('admin'), []);
  const canManageSubAdmins = adminAccount?.role === 'admin';
  const canBanEntities = canManageSubAdmins;
  const isSubAdminViewer = adminAccount?.role === 'subadmin';

  const handleLogout = () => {
    clearSession('admin');
    navigate('/login', { replace: true });
  };

  const handleToggleUserBan = async (userId: string, currentlyBanned: boolean) => {
    if (!canBanEntities) return;
    let reason = '';
    if (!currentlyBanned) {
      reason = window.prompt('Enter a reason for banning this user')?.trim() || '';
      if (!reason) {
        toast.error('Ban reason is required');
        return;
      }
    }
    setUserBanLoadingId(userId);
    try {
      const response = await api.patch(`/api/admin/users/${userId}/ban`, { banned: !currentlyBanned, reason });
      const updated = response.data?.data;
      if (updated) {
        setUsers((prev) => prev.map((user) => (user._id === userId ? { ...user, ...updated } : user)));
      }
      toast.success(`User ${currentlyBanned ? 'unbanned' : 'banned'}`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to update user');
    } finally {
      setUserBanLoadingId(null);
    }
  };

  const handleToggleProviderBan = async (providerId: string, currentlyBanned: boolean) => {
    if (!canBanEntities) return;
    let reason = '';
    if (!currentlyBanned) {
      reason = window.prompt('Enter a reason for banning this provider')?.trim() || '';
      if (!reason) {
        toast.error('Ban reason is required');
        return;
      }
    }
    setProviderBanLoadingId(providerId);
    try {
      const response = await api.patch(`/api/admin/providers/${providerId}/ban`, { banned: !currentlyBanned, reason });
      const updated = response.data?.data;
      if (updated) {
        setProviders((prev) => prev.map((provider) => (provider._id === providerId ? { ...provider, ...updated } : provider)));
      }
      toast.success(`Provider ${currentlyBanned ? 'unbanned' : 'banned'}`);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to update provider');
    } finally {
      setProviderBanLoadingId(null);
    }
  };

  const fetchSubAdmins = useCallback(async () => {
    if (!canManageSubAdmins) {
      setSubAdmins([]);
      setSubAdminsLoading(false);
      return;
    }
    setSubAdminsLoading(true);
    try {
      const response = await api.get('/api/admin/sub-admins');
      setSubAdmins(response.data?.data || []);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to load sub-admins');
    } finally {
      setSubAdminsLoading(false);
    }
  }, [canManageSubAdmins]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [ovRes, usrRes, provRes] = await Promise.all([
          api.get('/api/admin/overview'),
          api.get('/api/admin/users'),
          api.get('/api/admin/providers'),
        ]);
        if (!cancelled) {
          setOverview(ovRes.data?.data || null);
          setUsers(usrRes.data?.data || []);
          setProviders(provRes.data?.data || []);
        }
      } catch (e) {
        if (!cancelled) {
          setOverview(null);
          setUsers([]);
          setProviders([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    if (canManageSubAdmins) {
      void fetchSubAdmins();
    } else {
      setSubAdmins([]);
      setSubAdminsLoading(false);
    }
    return () => {
      cancelled = true;
    };
  }, [canManageSubAdmins, fetchSubAdmins]);

  const handleCreateSubAdmin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!newSubAdmin.name.trim() || !newSubAdmin.email.trim() || !newSubAdmin.phone.trim() || !newSubAdmin.password.trim()) {
      toast.error('Please fill in all fields');
      return;
    }
    setCreatingSubAdmin(true);
    try {
      await api.post('/api/admin/sub-admins', {
        name: newSubAdmin.name.trim(),
        email: newSubAdmin.email.trim(),
        phone: newSubAdmin.phone.trim(),
        password: newSubAdmin.password,
      });
      toast.success('Sub-admin created');
      setNewSubAdmin({ name: '', email: '', phone: '', password: '' });
      await fetchSubAdmins();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to create sub-admin');
    } finally {
      setCreatingSubAdmin(false);
    }
  };

  const handleSubAdminStatusChange = async (id: string, active: boolean) => {
    setUpdatingSubAdminId(id);
    try {
      await api.patch(`/api/admin/sub-admins/${id}/status`, { active });
      toast.success(`Sub-admin ${active ? 'activated' : 'suspended'}`);
      await fetchSubAdmins();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Failed to update status');
    } finally {
      setUpdatingSubAdminId(null);
    }
  };

  const totalBookings = overview?.bookings || 0;
  const pendingBookings = overview?.pendingBookings || 0;
  const completedBookings = overview?.completedBookings || 0;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-bold">Admin Dashboard</h1>
            <p className="text-sm text-muted-foreground">
              Signed in as {adminAccount?.name || 'Admin'} ({adminAccount?.role})
            </p>
          </div>
          <div className="flex items-center gap-3">
            {adminAccount?.role && (
              <Badge variant="outline" className="uppercase">
                {adminAccount.role}
              </Badge>
            )}
            <Button variant="outline" onClick={handleLogout}>
              Logout
            </Button>
          </div>
        </div>
        {isSubAdminViewer && (
          <Card className="mb-6">
            <CardContent className="p-4 text-sm text-muted-foreground">
              Limited controls: you are signed in as a sub-admin. Some management features might be hidden.
            </CardContent>
          </Card>
        )}

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview ? overview.users : '—'}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Providers</CardTitle>
              <Briefcase className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overview ? overview.providers : '—'}</div>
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
              <div className="text-2xl font-bold">—</div>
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
            {canManageSubAdmins && <TabsTrigger value="team">Team</TabsTrigger>}
          </TabsList>

          <TabsContent value="providers" className="space-y-4">
            {loading ? (
              <Card>
                <CardContent className="p-6 text-muted-foreground">Loading...</CardContent>
              </Card>
            ) : providers.map((provider) => (
              <Card key={provider._id}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-6">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="text-lg font-semibold">{provider.shopName || provider.name}</h3>
                        {provider.verified && <CheckCircle className="h-5 w-5 text-primary" />}
                      </div>
                      <Badge
                        variant="secondary"
                        className={`mb-2 ${provider.isBanned ? 'bg-destructive text-destructive-foreground' : ''}`}
                      >
                        {provider.isBanned ? 'Banned' : provider.category}
                      </Badge>
                      {!provider.isBanned && (
                        <p className="text-xs text-muted-foreground">Primary category: {provider.category}</p>
                      )}
                      <div className="grid grid-cols-2 gap-4 mt-3 text-sm">
                        <div>
                          <span className="text-muted-foreground">Completed Jobs:</span>
                          <span className="ml-2 font-semibold">{provider.completedJobs || 0}</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Rating:</span>
                          <span className="ml-2 font-semibold">{provider.rating || 0}/5</span>
                        </div>
                        <div>
                          <span className="text-muted-foreground">Contact:</span>
                          <span className="ml-2">{provider.phone}</span>
                        </div>
                        {provider.bannedReason && (
                          <div className="col-span-2 text-xs text-muted-foreground">
                            Last reason: {provider.bannedReason}
                          </div>
                        )}
                      </div>
                    </div>
                    {canBanEntities && (
                      <div className="flex flex-col items-end gap-2">
                        <Button
                          variant={provider.isBanned ? 'outline' : 'destructive'}
                          size="sm"
                          disabled={providerBanLoadingId === provider._id}
                          onClick={() => handleToggleProviderBan(provider._id, provider.isBanned)}
                        >
                          {providerBanLoadingId === provider._id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          {provider.isBanned ? 'Unban' : 'Ban provider'}
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="users" className="space-y-4">
            {loading ? (
              <Card>
                <CardContent className="p-6 text-muted-foreground">Loading...</CardContent>
              </Card>
            ) : users.map((user) => (
              <Card key={user._id}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between gap-6">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="text-lg font-semibold">{user.name}</h3>
                        {user.isBanned && (
                          <Badge className="bg-destructive text-destructive-foreground">Banned</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{user.email}</p>
                      <p className="text-sm text-muted-foreground">{user.phone}</p>
                      {user.bannedReason && (
                        <p className="text-xs text-muted-foreground mt-2">Last reason: {user.bannedReason}</p>
                      )}
                    </div>
                    {canBanEntities && (
                      <div className="flex flex-col items-end gap-2">
                        <Button
                          variant={user.isBanned ? 'outline' : 'destructive'}
                          size="sm"
                          disabled={userBanLoadingId === user._id}
                          onClick={() => handleToggleUserBan(user._id, user.isBanned)}
                        >
                          {userBanLoadingId === user._id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                          {user.isBanned ? 'Unban' : 'Ban user'}
                        </Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="bookings" className="space-y-4">
            <Card>
              <CardContent className="p-6">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Total</p>
                    <p className="text-2xl font-bold">{totalBookings}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Pending</p>
                    <p className="text-2xl font-bold">{pendingBookings}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Completed</p>
                    <p className="text-2xl font-bold">{completedBookings}</p>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground mt-4">
                  Detailed booking list requires an admin bookings endpoint. Summary uses /api/admin/overview.
                </p>
              </CardContent>
            </Card>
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
                  {/* Confirmed count not provided by overview; omitted */}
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
                  {providers.map((provider) => (
                    <div key={provider._id} className="flex justify-between items-center">
                      <span>{provider.shopName || provider.name}</span>
                      <div className="flex gap-4 text-sm">
                        <span className="text-muted-foreground">{provider.completedJobs || 0} jobs</span>
                        <span className="font-semibold">{provider.rating || 0}★</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {canManageSubAdmins && (
            <TabsContent value="team" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle>Invite Sub-admin</CardTitle>
                </CardHeader>
                <CardContent>
                  <form className="grid gap-4 md:grid-cols-2" onSubmit={handleCreateSubAdmin}>
                    <div className="space-y-2">
                      <Label htmlFor="subAdminName">Full name</Label>
                      <Input
                        id="subAdminName"
                        value={newSubAdmin.name}
                        onChange={(event) => setNewSubAdmin((prev) => ({ ...prev, name: event.target.value }))}
                        placeholder="e.g., Priya Sharma"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subAdminPhone">Phone</Label>
                      <Input
                        id="subAdminPhone"
                        value={newSubAdmin.phone}
                        onChange={(event) => setNewSubAdmin((prev) => ({ ...prev, phone: event.target.value }))}
                        placeholder="10-digit phone number"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subAdminEmail">Email</Label>
                      <Input
                        id="subAdminEmail"
                        type="email"
                        value={newSubAdmin.email}
                        onChange={(event) => setNewSubAdmin((prev) => ({ ...prev, email: event.target.value }))}
                        placeholder="name@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="subAdminPassword">Temporary password</Label>
                      <Input
                        id="subAdminPassword"
                        type="text"
                        value={newSubAdmin.password}
                        onChange={(event) => setNewSubAdmin((prev) => ({ ...prev, password: event.target.value }))}
                        placeholder="Min. 6 characters"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <Button type="submit" disabled={creatingSubAdmin}>
                        {creatingSubAdmin && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Create sub-admin
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Team members</CardTitle>
                </CardHeader>
                <CardContent>
                  {subAdminsLoading ? (
                    <div className="py-6 text-center text-sm text-muted-foreground">Loading sub-admins…</div>
                  ) : subAdmins.length === 0 ? (
                    <div className="py-6 text-center text-sm text-muted-foreground">No sub-admins yet.</div>
                  ) : (
                    <div className="space-y-4">
                      {subAdmins.map((member) => {
                        const isActive = member.accountStatus !== 'suspended';
                        return (
                          <div key={member._id} className="flex flex-col gap-3 rounded-md border p-4 md:flex-row md:items-center md:justify-between">
                            <div>
                              <p className="text-base font-semibold">{member.name}</p>
                              <p className="text-sm text-muted-foreground">{member.email}</p>
                              <p className="text-sm text-muted-foreground">{member.phone}</p>
                            </div>
                            <div className="flex items-center gap-3">
                              <Badge variant={isActive ? 'default' : 'secondary'}>
                                {isActive ? 'Active' : 'Suspended'}
                              </Badge>
                              <Button
                                variant={isActive ? 'outline' : 'default'}
                                size="sm"
                                disabled={updatingSubAdminId === member._id}
                                onClick={() => handleSubAdminStatusChange(member._id, !isActive)}
                              >
                                {updatingSubAdminId === member._id && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {isActive ? 'Suspend' : 'Activate'}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
};
