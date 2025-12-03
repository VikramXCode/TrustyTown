import { useState, useEffect, useCallback, useRef } from 'react';
import { Bell, CheckCheck, Trash2, Calendar, DollarSign, Users, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useSocket } from '@/contexts/SocketContext';
import { useToast } from '@/hooks/use-toast';
import api from '@/lib/api';
import { formatDistanceToNow } from 'date-fns';

interface Notification {
  _id: string;
  type: 'booking' | 'payment' | 'referral' | 'system' | 'review';
  title: string;
  message: string;
  read: boolean;
  relatedBooking?: string;
  actionUrl?: string;
  createdAt: string;
}

const UserNotifications = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const { socket } = useSocket();
  const { toast } = useToast();
  const notificationsRef = useRef<Notification[]>([]);

  const updateNotifications = useCallback((
    updater: Notification[] | ((prev: Notification[]) => Notification[])
  ) => {
    setNotifications((prev) => {
      const next = typeof updater === 'function'
        ? (updater as (prev: Notification[]) => Notification[])(prev)
        : updater;
      notificationsRef.current = next;
      return next;
    });
  }, []);

  const markAllNotificationsAsRead = useCallback(
    async (
      { silent = false, updateState = true }: { silent?: boolean; updateState?: boolean } = {}
    ) => {
      try {
        const hadUnread = notificationsRef.current.some((n) => !n.read);
        if (!hadUnread) {
          return;
        }

        await api.put('/api/notifications/mark-all-read');

        if (updateState) {
          updateNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        } else {
          notificationsRef.current = notificationsRef.current.map((n) => ({ ...n, read: true }));
        }

        window.dispatchEvent(new CustomEvent('notifications:mark-all-read'));

        if (!silent) {
          toast({
            title: 'Success',
            description: 'All notifications marked as read',
          });
        }
      } catch (error) {
        if (!silent) {
          toast({
            title: 'Error',
            description: 'Failed to update notifications',
            variant: 'destructive',
          });
        } else {
          console.error('Auto mark notifications as read failed:', error);
        }
      }
    },
    [toast, updateNotifications]
  );

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const response = await api.get('/api/notifications');
      const payload = response.data?.data || response.data;
      updateNotifications(payload);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load notifications',
        variant: 'destructive'
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchNotifications();

    // Listen for new notifications
    if (socket) {
      socket.on('newNotification', (notification: Notification) => {
        updateNotifications(prev => [notification, ...prev]);
        
        // Show toast for new notification
        toast({
          title: notification.title,
          description: notification.message,
        });
      });
    }

    return () => {
      if (socket) {
        socket.off('newNotification');
      }
    };
  }, [fetchNotifications, socket, toast, updateNotifications]);

  useEffect(() => {
    notificationsRef.current = notifications;
  }, [notifications]);

  useEffect(() => {
    return () => {
      void markAllNotificationsAsRead({ silent: true, updateState: false });
    };
  }, [markAllNotificationsAsRead]);

  const markAsRead = async (id: string) => {
    try {
      await api.put(`/api/notifications/${id}/read`);

      updateNotifications(prev => {
        const next = prev.map(n => n._id === id ? { ...n, read: true } : n);
        if (next.every(n => n.read)) {
          window.dispatchEvent(new CustomEvent('notifications:mark-all-read'));
        }
        return next;
      });
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    if (!notifications.some(n => !n.read)) {
      toast({
        title: 'All caught up',
        description: 'No unread notifications left.',
      });
      return;
    }
    await markAllNotificationsAsRead();
  };

  const deleteNotification = async (id: string) => {
    try {
      await api.delete(`/api/notifications/${id}`);

      updateNotifications(prev => prev.filter(n => n._id !== id));

      toast({
        title: 'Deleted',
        description: 'Notification removed',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete notification',
        variant: 'destructive'
      });
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'booking':
        return <Calendar className="h-5 w-5 text-blue-600" />;
      case 'payment':
        return <DollarSign className="h-5 w-5 text-green-600" />;
      case 'referral':
        return <Users className="h-5 w-5 text-purple-600" />;
      case 'system':
        return <Info className="h-5 w-5 text-gray-600" />;
      default:
        return <Bell className="h-5 w-5 text-gray-600" />;
    }
  };

  const filteredNotifications = notifications.filter(n => 
    filter === 'all' || (filter === 'unread' && !n.read)
  );

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
        <p className="text-gray-600 mt-2">Stay updated with your bookings and activities</p>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            variant={filter === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('all')}
          >
            All ({notifications.length})
          </Button>
          <Button
            variant={filter === 'unread' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('unread')}
          >
            Unread ({unreadCount})
          </Button>
        </div>

        {unreadCount > 0 && (
          <Button variant="ghost" size="sm" onClick={markAllAsRead}>
            <CheckCheck className="h-4 w-4 mr-2" />
            Mark all as read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Loading notifications...</p>
        </div>
      ) : filteredNotifications.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Bell className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">
              {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((notification) => (
            <Card
              key={notification._id}
              className={`transition-all ${!notification.read ? 'border-l-4 border-l-blue-600 bg-blue-50/30' : ''}`}
            >
              <CardContent className="pt-4">
                <div className="flex gap-4">
                  <div className="flex-shrink-0">
                    <div className={`p-2 rounded-full ${!notification.read ? 'bg-white' : 'bg-gray-100'}`}>
                      {getNotificationIcon(notification.type)}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900">
                          {notification.title}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">
                          {notification.message}
                        </p>
                        <p className="text-xs text-gray-500 mt-2">
                          {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                        </p>
                      </div>

                      {!notification.read && (
                        <Badge variant="secondary" className="bg-blue-100 text-blue-700">
                          New
                        </Badge>
                      )}
                    </div>

                    <div className="flex gap-2 mt-3">
                      {!notification.read && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => markAsRead(notification._id)}
                        >
                          <CheckCheck className="h-4 w-4 mr-1" />
                          Mark as read
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteNotification(notification._id)}
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default UserNotifications;
