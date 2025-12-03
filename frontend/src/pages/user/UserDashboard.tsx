import { useState, useEffect } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { Home, Calendar, Bell, User, LogOut, Briefcase } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import api from '@/lib/api';
import { clearSession, getAccount, setActiveRole } from '@/lib/session';

const UserDashboard = () => {
  const [unreadCount, setUnreadCount] = useState(0);
  const [userName, setUserName] = useState('User');
  const location = useLocation();
  const navigate = useNavigate();
  const userAccount = getAccount('user');
  const providerAccount = getAccount('provider');
  const showSwitchToProvider = Boolean(
    userAccount?.hasBothAccounts &&
    userAccount?.email &&
    providerAccount?.email &&
    userAccount.email.toLowerCase() === providerAccount.email.toLowerCase()
  );

  useEffect(() => {
    // Fetch user info and unread notifications
    const fetchUserData = async () => {
      try {
        const user = getAccount('user');
        setUserName(user?.name || 'User');
        
        const response = await api.get('/api/notifications');
        
  const payload = (response.data?.data || response.data) as any[];
  const unread = payload.filter((n: any) => !n.read).length;
        setUnreadCount(unread);
      } catch (error) {
        console.error('Error fetching user data:', error);
      }
    };

    fetchUserData();
  }, [location]);

  useEffect(() => {
    const handleNotificationsCleared = () => setUnreadCount(0);
    window.addEventListener('notifications:mark-all-read', handleNotificationsCleared);
    return () => {
      window.removeEventListener('notifications:mark-all-read', handleNotificationsCleared);
    };
  }, []);

  const handleLogout = () => {
    clearSession('user');
    navigate('/auth');
  };

  const handleSwitchToProvider = () => {
    if (!showSwitchToProvider) {
      return;
    }
    if (userAccount && providerAccount) {
      setActiveRole('provider');
      navigate('/provider/dashboard');
    }
  };

  const menuItems = [
    { icon: Home, label: 'Browse Services', path: '/user/browse' },
    { icon: Calendar, label: 'My Bookings', path: '/user/bookings' },
    { icon: Bell, label: 'Notifications', path: '/user/notifications', badge: unreadCount },
    { icon: User, label: 'Profile', path: '/user/profile' },
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Bar with main navigation */}
      <div className="bg-white border-b border-gray-200 fixed top-0 left-0 right-0 z-40">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <h1 className="text-xl font-bold text-blue-600">Trusty Town</h1>
            <nav className="hidden md:flex items-center gap-2">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link key={item.path} to={item.path} className={`px-3 py-2 rounded-md text-sm font-medium flex items-center gap-2 transition-colors ${
                    isActive ? 'bg-blue-50 text-blue-600' : 'text-gray-700 hover:bg-gray-100'
                  }`}>
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                    {item.badge && item.badge > 0 ? (
                      <Badge variant="destructive" className="ml-1">{item.badge}</Badge>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden sm:block text-sm text-gray-600">
              Welcome, <span className="font-semibold">{userName}</span>
            </span>
            
            <Link to="/user/notifications" className="relative">
              <Button variant="ghost" size="icon">
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs">
                    {unreadCount}
                  </Badge>
                )}
              </Button>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                  <Avatar>
                    <AvatarImage src="" alt={userName} />
                    <AvatarFallback>{userName.charAt(0).toUpperCase()}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/user/profile')}>
                  <User className="mr-2 h-4 w-4" />
                  Profile
                </DropdownMenuItem>
                {showSwitchToProvider && (
                  <DropdownMenuItem onClick={handleSwitchToProvider}>
                    <Briefcase className="mr-2 h-4 w-4" />
                    Switch to Provider
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="pt-14 min-h-screen">
        <div className="p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default UserDashboard;
