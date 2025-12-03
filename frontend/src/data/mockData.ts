export type UserRole = 'user' | 'provider' | 'admin';

export type ServiceCategory = 
  | 'Electrician' 
  | 'Plumber' 
  | 'AC Repair / Technician'
  | 'Cleaner / Home Cleaning'
  | 'Carpenter' 
  | 'Painter'
  | 'Appliance Repair'
  | 'Pest Control'
  | 'Car / Bike Mechanic'
  | 'Salon / Beauty Services'
  | 'Home Tutor / Coaching'
  | 'Laundry / Dry Cleaning'
  | 'Movers & Packers'
  | 'Computer / Laptop Repair'
  | 'Security Services / Guards'
  | 'Tailoring / Stitching Services'
  | 'Photography / Videography'
  | 'Plumbing & Sanitation'
  | 'Event Planning / Decoration'
  | 'Other Services';

export type BookingStatus = 'pending' | 'confirmed' | 'working' | 'completed' | 'declined';

// Service categories with icons
export const serviceCategories = [
  { name: 'Electrician' as ServiceCategory, icon: 'Zap' },
  { name: 'Plumber' as ServiceCategory, icon: 'Droplet' },
  { name: 'AC Repair / Technician' as ServiceCategory, icon: 'Wind' },
  { name: 'Cleaner / Home Cleaning' as ServiceCategory, icon: 'Sparkles' },
  { name: 'Carpenter' as ServiceCategory, icon: 'Hammer' },
  { name: 'Painter' as ServiceCategory, icon: 'Paintbrush' },
  { name: 'Appliance Repair' as ServiceCategory, icon: 'Settings' },
  { name: 'Pest Control' as ServiceCategory, icon: 'Bug' },
  { name: 'Car / Bike Mechanic' as ServiceCategory, icon: 'Car' },
  { name: 'Salon / Beauty Services' as ServiceCategory, icon: 'Scissors' },
  { name: 'Home Tutor / Coaching' as ServiceCategory, icon: 'BookOpen' },
  { name: 'Laundry / Dry Cleaning' as ServiceCategory, icon: 'Shirt' },
  { name: 'Movers & Packers' as ServiceCategory, icon: 'Truck' },
  { name: 'Computer / Laptop Repair' as ServiceCategory, icon: 'Monitor' },
  { name: 'Security Services / Guards' as ServiceCategory, icon: 'Shield' },
  { name: 'Tailoring / Stitching Services' as ServiceCategory, icon: 'Scissors' },
  { name: 'Photography / Videography' as ServiceCategory, icon: 'Camera' },
  { name: 'Plumbing & Sanitation' as ServiceCategory, icon: 'Droplets' },
  { name: 'Event Planning / Decoration' as ServiceCategory, icon: 'PartyPopper' },
  { name: 'Other Services' as ServiceCategory, icon: 'Wrench' },
];

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  category?: ServiceCategory;
  shopName?: string;
  address?: string;
  rating?: number;
  completedJobs?: number;
  verified?: boolean;
  specialization?: string;
  badges?: string[];
  referralPoints?: number;
  estimatedPrice?: number;
  responseTime?: string;
}

export interface Booking {
  id: string;
  userId: string;
  providerId: string;
  serviceType: ServiceCategory;
  scheduledTime: string;
  estimatedDuration: number;
  estimatedPrice: number;
  status: BookingStatus;
  address: string;
  notes?: string;
  referredBy?: string;
}

export interface Notification {
  id: string;
  userId: string;
  message: string;
  type: 'delay' | 'booking' | 'referral' | 'general';
  timestamp: string;
  read: boolean;
}

export interface ServiceHistory {
  id: string;
  bookingId: string;
  providerId: string;
  userId: string;
  serviceType: ServiceCategory;
  completedDate: string;
  cost: number;
  rating: number;
  feedback: string;
  billUrl?: string;
  warrantyInfo?: string;
  nextServiceDate?: string;
}

export const mockUsers: User[] = [
  {
    id: 'u1',
    name: 'Priya Kumar',
    email: 'priya@example.com',
    phone: '9876543210',
    role: 'user',
  },
  {
    id: 'u2',
    name: 'Rahul Sharma',
    email: 'rahul@example.com',
    phone: '9876543211',
    role: 'user',
  },
  {
    id: 'p1',
    name: 'Ravi',
    email: 'ravi@example.com',
    phone: '9876543212',
    role: 'provider',
    category: 'Plumber',
    shopName: 'Ravi Plumbing Services',
    address: '123 Main Street, Bangalore',
    rating: 4.9,
    completedJobs: 25,
    verified: true,
    specialization: 'Pipe leakage, bathroom fitting, water tank installation',
    badges: ['Fast Responder', 'Quality Work', '6 Months Badge'],
    referralPoints: 50,
    estimatedPrice: 500,
    responseTime: '15 mins',
  },
  {
    id: 'p2',
    name: 'Anil',
    email: 'anil@example.com',
    phone: '9876543213',
    role: 'provider',
    category: 'Electrician',
    shopName: 'Anil Electrician',
    address: '456 Park Road, Bangalore',
    rating: 4.8,
    completedJobs: 42,
    verified: true,
    specialization: 'Wiring, switchboard repair, ceiling fan installation',
    badges: ['Verified', 'Top Rated', '1 Year Badge'],
    referralPoints: 120,
    estimatedPrice: 400,
    responseTime: '10 mins',
  },
  {
    id: 'p3',
    name: 'Suresh',
    email: 'suresh@example.com',
    phone: '9876543214',
    role: 'provider',
    category: 'Plumber',
    shopName: 'Suresh Plumbing Solutions',
    address: '789 Lake View, Bangalore',
    rating: 4.7,
    completedJobs: 18,
    verified: true,
    specialization: 'Drainage issues, tap replacement, pipe fitting',
    badges: ['Reliable', 'Quality Service'],
    referralPoints: 30,
    estimatedPrice: 450,
    responseTime: '20 mins',
  },
  {
    id: 'p4',
    name: 'Priya Cleaner',
    email: 'priyac@example.com',
    phone: '9876543215',
    role: 'provider',
    category: 'Cleaner / Home Cleaning',
    shopName: 'Sparkle Home Cleaning',
    address: '321 Garden Avenue, Bangalore',
    rating: 4.9,
    completedJobs: 67,
    verified: true,
    specialization: 'Deep cleaning, bathroom cleaning, kitchen cleaning',
    badges: ['Top Rated', 'Fast Service', '2 Years Badge'],
    referralPoints: 200,
    estimatedPrice: 800,
    responseTime: '5 mins',
  },
  {
    id: 'a1',
    name: 'Admin User',
  email: 'admin@trustytown.site',
    phone: '9999999999',
    role: 'admin',
  },
];

export const mockBookings: Booking[] = [
  {
    id: 'b1',
    userId: 'u1',
    providerId: 'p1',
    serviceType: 'Plumber',
    scheduledTime: '2025-10-25T15:00:00',
    estimatedDuration: 60,
    estimatedPrice: 500,
    status: 'confirmed',
    address: '45 MG Road, Bangalore',
    notes: 'Kitchen sink leakage',
  },
  {
    id: 'b2',
    userId: 'u2',
    providerId: 'p2',
    serviceType: 'Electrician',
    scheduledTime: '2025-10-25T14:00:00',
    estimatedDuration: 45,
    estimatedPrice: 400,
    status: 'working',
    address: '78 Brigade Road, Bangalore',
    notes: 'Ceiling fan not working',
  },
  {
    id: 'b3',
    userId: 'u1',
    providerId: 'p4',
    serviceType: 'Cleaner / Home Cleaning',
    scheduledTime: '2025-10-26T10:00:00',
    estimatedDuration: 120,
    estimatedPrice: 800,
    status: 'pending',
    address: '45 MG Road, Bangalore',
    notes: 'Full house deep cleaning',
  },
];

export const mockNotifications: Notification[] = [
  {
    id: 'n1',
    userId: 'u1',
    message: 'Ravi will be late by 15 minutes for your 3 PM booking',
    type: 'delay',
    timestamp: '2025-10-25T14:30:00',
    read: false,
  },
  {
    id: 'n2',
    userId: 'u1',
    message: 'Your booking with Anil has been confirmed',
    type: 'booking',
    timestamp: '2025-10-25T10:00:00',
    read: true,
  },
  {
    id: 'n3',
    userId: 'p1',
    message: 'You earned 50 referral points from Suresh completing a job!',
    type: 'referral',
    timestamp: '2025-10-24T16:00:00',
    read: false,
  },
];

export const mockServiceHistory: ServiceHistory[] = [
  {
    id: 'sh1',
    bookingId: 'b_old_1',
    providerId: 'p2',
    userId: 'u1',
    serviceType: 'AC Repair / Technician',
    completedDate: '2025-10-20T15:00:00',
    cost: 1200,
    rating: 5,
    feedback: 'Excellent service, very professional',
    billUrl: '/bills/invoice_001.pdf',
    warrantyInfo: '6 months warranty on parts',
    nextServiceDate: '2026-04-20',
  },
  {
    id: 'sh2',
    bookingId: 'b_old_2',
    providerId: 'p1',
    userId: 'u1',
    serviceType: 'Plumber',
    completedDate: '2025-09-15T11:00:00',
    cost: 600,
    rating: 4,
    feedback: 'Good work, came on time',
  },
];
