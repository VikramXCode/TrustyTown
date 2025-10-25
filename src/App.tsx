import { useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { Auth } from "./pages/Auth";
import { Home } from "./pages/Home";
import { ProviderProfile } from "./pages/ProviderProfile";
import { Bookings } from "./pages/Bookings";
import { Notifications } from "./pages/Notifications";
import { ServiceHistory } from "./pages/ServiceHistory";
import { Admin } from "./pages/Admin";
import NotFound from "./pages/NotFound";
import { mockNotifications } from "./data/mockData";

const queryClient = new QueryClient();

const App = () => {
  const [currentUser, setCurrentUser] = useState<any>(null);

  const handleLogin = (user: any) => {
    setCurrentUser(user);
  };

  const handleLogout = () => {
    setCurrentUser(null);
  };

  const unreadCount = mockNotifications.filter(n => !n.read && n.userId === currentUser?.id).length;

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          {currentUser && <Navbar currentUser={currentUser} onLogout={handleLogout} unreadNotifications={unreadCount} />}
          <Routes>
            <Route path="/auth" element={<Auth onLogin={handleLogin} />} />
            <Route path="/" element={currentUser ? <Home /> : <Navigate to="/auth" />} />
            <Route path="/provider/:id" element={currentUser ? <ProviderProfile /> : <Navigate to="/auth" />} />
            <Route path="/bookings" element={currentUser ? <Bookings /> : <Navigate to="/auth" />} />
            <Route path="/notifications" element={currentUser ? <Notifications /> : <Navigate to="/auth" />} />
            <Route path="/history" element={currentUser ? <ServiceHistory /> : <Navigate to="/auth" />} />
            <Route path="/admin" element={currentUser?.role === 'admin' ? <Admin /> : <Navigate to="/" />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
