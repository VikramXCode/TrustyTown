import { useEffect, useState, useCallback, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bell, Clock, TrendingUp, Gift, Info } from 'lucide-react';
import api from '@/lib/api';
import { useSocket } from '@/contexts/SocketContext';
import { toast } from 'sonner';
import { getAccount } from '@/lib/session';

const notificationIcons = {
  delay: Clock,
  booking: Bell,
  referral: Gift,
  general: Info,
};

export const Notifications = () => {
  const [notifications, setNotifications] = useState<any[]>([]);
  const { socket } = useSocket();
  const notificationsRef = useRef<any[]>([]);

  const updateNotifications = useCallback((updater: any[] | ((prev: any[]) => any[])) => {
    setNotifications((prev) => {
      const next = typeof updater === 'function'
        ? (updater as (prev: any[]) => any[])(prev)
        : updater;
      notificationsRef.current = next;
      return next;
    });
  }, []);

  const userData = getAccount();

  const isProvider = userData?.role === 'provider';

  const markAllAsRead = useCallback(async (
    { silent = true, updateState = true }: { silent?: boolean; updateState?: boolean } = {}
  ) => {
    try {
      const hadUnread = notificationsRef.current.some((n: any) => !n.read);
      if (!hadUnread) {
        return;
      }

      if (isProvider) {
        await api.patch('/api/provider/notifications/read-all');
      } else {
        await api.put('/api/notifications/mark-all-read');
      }

      if (updateState) {
        updateNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      } else {
        notificationsRef.current = notificationsRef.current.map((n: any) => ({ ...n, read: true }));
      }

      window.dispatchEvent(new CustomEvent('notifications:mark-all-read'));

      if (!silent) {
        toast.success('All notifications marked as read');
      }
    } catch (error) {
      if (!silent) {
        toast.error('Failed to mark notifications as read');
      } else {
        console.error('Failed to mark notifications as read', error);
      }
    }
  }, [isProvider, updateNotifications]);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const url = isProvider ? '/api/provider/notifications' : '/api/notifications';
        const { data } = await api.get(url);
        const items = data?.data || data;
        updateNotifications(items || []);
      } catch (e: any) {
        console.error('Failed to load notifications', e);
      }
    };
    fetchNotifications();
  }, [isProvider, updateNotifications]);

  useEffect(() => {
    if (!socket) return;
    const handler = (notif: any) => {
      updateNotifications((prev) => [notif, ...prev]);
      toast.success(notif?.title || 'New notification');
    };
    socket.on('newNotification', handler);
    return () => {
      socket.off('newNotification', handler);
    };
  }, [isProvider, socket, updateNotifications]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  useEffect(() => {
    return () => {
      void markAllAsRead({ silent: true, updateState: false });
    };
  }, [markAllAsRead]);

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold mb-8">Notifications</h1>

        <div className="space-y-3 max-w-2xl">
          {notifications.map((notification: any) => {
            const Icon = notificationIcons[notification.type as keyof typeof notificationIcons] || Bell;
            return (
              <Card
                key={notification._id || notification.id}
                className={`transition-all hover:shadow-md ${
                  !notification.read ? 'border-primary bg-primary/5' : ''
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex gap-4">
                    <div
                      className={`flex-shrink-0 h-10 w-10 rounded-full flex items-center justify-center ${
                        notification.type === 'delay'
                          ? 'bg-warning/20 text-warning'
                          : notification.type === 'referral'
                          ? 'bg-success/20 text-success'
                          : 'bg-primary/20 text-primary'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm text-muted-foreground">{notification.title}</p>
                      <p className={`${!notification.read ? 'font-semibold' : ''}`}>
                        {notification.message}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {new Date(notification.createdAt || notification.timestamp).toLocaleString()}
                      </p>
                    </div>
                    {!notification.read && (
                      <Badge className="flex-shrink-0 h-fit">New</Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {notifications.length === 0 && (
            <Card>
              <CardContent className="py-12 text-center">
                <Bell className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <p className="text-muted-foreground">No notifications</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
