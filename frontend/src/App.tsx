import { useEffect, useState, type ReactNode } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";
import LandingLayout from "./layouts/LandingLayout";
import { LandingPage } from "./pages/marketing/LandingPage";
import { ServicesPage } from "./pages/marketing/ServicesPage";
import { HowItWorksPage } from "./pages/marketing/HowItWorksPage";
import { AboutPage } from "./pages/marketing/AboutPage";
import { ContactPage } from "./pages/marketing/ContactPage";
import { SearchResultsPage } from "./pages/marketing/SearchResultsPage";
import { ServiceCategoryPage } from "./pages/marketing/ServiceCategoryPage";
import { ElectricianServicePage } from "./pages/marketing/services/ElectricianServicePage";
import { Auth } from "./pages/Auth";
import { ProviderDashboard } from "./pages/provider/ProviderDashboard";
import { ProviderDashboardHome } from "./pages/provider/ProviderDashboardHome";
import { ProviderBookings } from "./pages/provider/ProviderBookings";
import { ProviderEarnings } from "./pages/provider/ProviderEarnings";
import { ProviderNotifications } from "./pages/provider/ProviderNotifications";
import { ProviderProfile as ProviderProfileSettings } from "./pages/provider/ProviderProfile";
import { ProviderProfile as PublicProviderProfile } from "./pages/ProviderProfile";
import { ProviderHelp } from "./pages/provider/ProviderHelp";
import UserDashboard from "./pages/user/UserDashboard";
import BrowseServices from "./pages/user/BrowseServices";
import NewBooking from "./pages/user/NewBooking";
import UserBookings from "./pages/user/UserBookings";
import UserNotifications from "./pages/user/UserNotifications";
import UserProfile from "./pages/user/UserProfile";
import NotFound from "./pages/NotFound";
import { Admin } from "./pages/Admin";
import { getAccount, setActiveRole, clearSession, getActiveRole } from "./lib/session";
import type { SessionRole } from "./lib/session";

const queryClient = new QueryClient();

const App = () => {
  const [currentUser, setCurrentUser] = useState<any>(null);

  const handleLogin = (user: any) => {
    setCurrentUser(user);
    const effectiveRole = user?.role === 'subadmin' ? 'admin' : user?.role;
    if (effectiveRole === 'user' || effectiveRole === 'provider' || effectiveRole === 'admin') {
      setActiveRole(effectiveRole);
    }
  };

  const handleLogout = (role?: SessionRole) => {
    const targetRole = role ?? (currentUser?.role as SessionRole | undefined) ?? getActiveRole();
    if (targetRole) {
      clearSession(targetRole);
    }
    setCurrentUser(null);
  };

  // Persist session across hard refreshes: load user from storage helpers
  useEffect(() => {
    const stored = getAccount();
    if (stored) {
      setCurrentUser(stored);
    }
  }, []);

  const RequireUser = ({ children }: { children: ReactNode }) => {
    const userAccount = currentUser?.role === 'user' ? currentUser : getAccount('user');
    const currentIdentifier = currentUser?._id ?? currentUser?.id ?? currentUser?.userId ?? null;
    const storedIdentifier = userAccount?._id ?? userAccount?.id ?? userAccount?.userId ?? null;

    useEffect(() => {
      if (!userAccount) return;
      setActiveRole('user');
      if (currentUser?.role !== 'user' || currentIdentifier !== storedIdentifier) {
        setCurrentUser(userAccount);
      }
    }, [userAccount, currentUser?.role, currentIdentifier, storedIdentifier]);

    if (!userAccount) {
      return <Navigate to="/login" replace />;
    }

    return <>{children}</>;
  };

  const RequireProvider = ({ children }: { children: ReactNode }) => {
    const providerAccount = currentUser?.role === 'provider' ? currentUser : getAccount('provider');
    const currentIdentifier = currentUser?._id ?? currentUser?.id ?? currentUser?.userId ?? null;
    const storedIdentifier = providerAccount?._id ?? providerAccount?.id ?? providerAccount?.userId ?? null;

    useEffect(() => {
      if (!providerAccount) return;
      setActiveRole('provider');
      if (currentUser?.role !== 'provider' || currentIdentifier !== storedIdentifier) {
        setCurrentUser(providerAccount);
      }
    }, [providerAccount, currentUser?.role, currentIdentifier, storedIdentifier]);

    if (!providerAccount) {
      return <Navigate to="/login" replace />;
    }

    return <>{children}</>;
  };

  const RequireAdmin = ({ children }: { children: ReactNode }) => {
    const storedAccount =
      currentUser && (currentUser.role === 'admin' || currentUser.role === 'subadmin')
        ? currentUser
        : getAccount('admin');

    useEffect(() => {
      if (!storedAccount) return;
      const storedIdentifier = storedAccount?._id ?? storedAccount?.id ?? storedAccount?.userId ?? null;
      const currentIdentifier = currentUser?._id ?? currentUser?.id ?? currentUser?.userId ?? null;
      setActiveRole('admin');
      const mismatch =
        !currentUser ||
        currentUser.role !== storedAccount.role ||
        storedIdentifier !== currentIdentifier;
      if (mismatch) {
        setCurrentUser(storedAccount);
      }
    }, [storedAccount, currentUser?._id, currentUser?.id, currentUser?.userId, currentUser?.role]);

    if (!storedAccount) {
      return <Navigate to="/login" replace />;
    }

    return <>{children}</>;
  };

  const router = createBrowserRouter([
    {
      path: "/admin",
      element: (
        <RequireAdmin>
          <Admin />
        </RequireAdmin>
      )
    },
    {
      path: "/",
      element: <LandingLayout />,
      children: [
        { index: true, element: <LandingPage /> },
        { path: "services", element: <ServicesPage /> },
        { path: "how-it-works", element: <HowItWorksPage /> },
        { path: "about", element: <AboutPage /> },
        { path: "contact", element: <ContactPage /> },
        { path: "search", element: <SearchResultsPage /> },
        { path: "services/electrician", element: <ElectricianServicePage /> },
        { path: "services/:categorySlug", element: <ServiceCategoryPage /> },
      ],
    },
    { path: "/login", element: <Auth onLogin={handleLogin} /> },
    { path: "/signup", element: <Auth onLogin={handleLogin} /> },
    { path: "/provider-signup", element: <Auth onLogin={handleLogin} /> },
    { path: "/auth", element: <Navigate to="/login" replace /> },
    {
      path: "/provider",
      element: (
        <RequireProvider>
          <ProviderDashboard
            user={currentUser?.role === 'provider' ? currentUser : getAccount('provider')}
            onLogout={() => handleLogout('provider')}
          />
        </RequireProvider>
      ),
      children: [
        { index: true, element: <Navigate to="/provider/dashboard" replace /> },
        { path: "dashboard", element: <ProviderDashboardHome /> },
        { path: "bookings", element: <ProviderBookings /> },
        { path: "earnings", element: <ProviderEarnings /> },
        { path: "notifications", element: <ProviderNotifications /> },
        { path: "profile", element: <ProviderProfileSettings /> },
        { path: "help", element: <ProviderHelp /> },
      ],
    },
    {
      path: "/user",
      element: (
        <RequireUser>
          <UserDashboard />
        </RequireUser>
      ),
      children: [
        { index: true, element: <Navigate to="/user/browse" replace /> },
        { path: "browse", element: <BrowseServices /> },
        { path: "bookings", element: <UserBookings /> },
        { path: "bookings/new", element: <NewBooking /> },
        { path: "provider/:id", element: <PublicProviderProfile /> },
        { path: "notifications", element: <UserNotifications /> },
        { path: "profile", element: <UserProfile /> },
      ],
    },
    { path: "*", element: <NotFound /> },
  ], {
    // Opt-in to relative splat path behavior early (v7)
    // @ts-ignore - depending on installed router version, this flag may not be typed here yet
    future: { v7_relativeSplatPath: true }
  });

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <RouterProvider router={router} future={{ v7_startTransition: true }} />
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
