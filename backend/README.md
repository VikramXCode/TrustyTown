# 🚀 Trusty Town - Quick Start Guide

## Backend Setup Complete! ✅

Your backend has been successfully configured with:
- ✅ Express.js server
- ✅ MongoDB integration
- ✅ JWT authentication
- ✅ RESTful API endpoints
- ✅ User, Booking, and Notification models

## 📋 Next Steps

### 1. Start MongoDB
Make sure MongoDB is running on your system:

**Windows:**
```powershell
net start MongoDB
```

Or if MongoDB is not running as a service:
```powershell
mongod
```

**Verify MongoDB is running:**
```powershell
mongosh
# Should connect to mongodb://localhost:27017
```

### 2. Start the Application

**Option A: Run everything together (Frontend + Backend)**
```powershell
npm run dev:all
```

**Option B: Run separately**

Terminal 1 (Backend):
```powershell
npm run server
```

Terminal 2 (Frontend):
```powershell
npm run dev
```

### 3. Access the Application

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000/api
- **Health Check:** http://localhost:5000/api/health

## 🗂️ Backend Structure

```
server/
├── config/
│   └── db.js                 # MongoDB connection
├── models/
│   ├── User.model.js         # User schema
│   ├── Booking.model.js      # Booking schema
│   └── Notification.model.js # Notification schema
├── routes/
│   ├── auth.routes.js        # Authentication endpoints
│   ├── user.routes.js        # User management
│   ├── booking.routes.js     # Booking management
│   └── notification.routes.js # Notifications
├── middleware/
│   └── auth.middleware.js    # JWT authentication
└── server.js                 # Main server file
```

## 🔑 Environment Variables

**.env** (Backend):
```env
MONGODB_URI=mongodb://localhost:27017/trusty-town
PORT=5000
NODE_ENV=development
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
CLIENT_URL=http://localhost:5173
```

**.env.local** (Frontend):
```env
VITE_API_URL=http://localhost:5000/api
```

## 📡 API Endpoints

### Authentication
- `POST /api/auth/register` - Register user
- `POST /api/auth/login` - Login user

### Users
- `GET /api/users/providers` - Get all providers
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update profile

### Bookings
- `POST /api/bookings` - Create booking
- `GET /api/bookings` - Get bookings
- `PUT /api/bookings/:id/status` - Update status
- `PUT /api/bookings/:id/review` - Add review

### Referrals & Pinned Providers
- `POST /api/referrals/tokens` *(provider)* - Generate referral token for a user
- `GET /api/referrals/tokens` *(provider/user)* - View referral tokens and their status
- `POST /api/referrals/tokens/accept` *(user)* - Accept referral invitation and set commission
- `POST /api/referrals/tokens/reject` *(user)* - Reject referral invitation and flag abuse
- `GET /api/referrals/analytics` *(provider)* - Referral performance metrics and limits
- `GET /api/referrals/pinned` *(user)* - Prioritized list of pinned providers
- `POST /api/referrals/pinned/:providerId` *(user)* - Pin a provider
- `DELETE /api/referrals/pinned/:providerId` *(user)* - Unpin a provider
- `GET /api/admin/referrals/settings` *(admin)* - Current referral configuration
- `POST /api/admin/referrals/settings` *(admin)* - Update referral configuration (limits, tiers)
- `GET /api/admin/referrals/transactions` *(admin)* - Review referral payouts & disputes
- `GET /api/admin/referrals/dashboard` *(admin)* - Global referral overview

### Notifications
- `GET /api/notifications` - Get notifications
- `PUT /api/notifications/:id/read` - Mark as read

## 🛠️ Testing the API

You can test the API using:
- **Thunder Client** (VS Code Extension)
- **Postman**
- **cURL**

Example:
```powershell
# Health check
curl http://localhost:5000/api/health

# Register user
curl -X POST http://localhost:5000/api/auth/register `
  -H "Content-Type: application/json" `
  -d '{"name":"John Doe","email":"john@example.com","password":"123456","phone":"1234567890","role":"user"}'
```

## 🔧 Frontend Integration

The API client is ready at `src/lib/api.ts`:

```typescript
import { authAPI, usersAPI, bookingsAPI } from '@/lib/api';

// Login
const response = await authAPI.login({ email, password });

// Get providers
const providers = await usersAPI.getProviders();

// Create booking
const booking = await bookingsAPI.createBooking(bookingData);
```

## 📝 Next Development Steps

1. Update Auth.tsx to use real API instead of mock data
2. Update Home.tsx to fetch providers from API
3. Update Bookings.tsx to use real booking data
4. Update Notifications.tsx to use real notifications
5. Add loading states and error handling
6. Implement real-time updates (Socket.io - optional)

## ⚠️ Important Notes

- Change JWT_SECRET in production
- Never commit .env files to version control
- Use environment-specific configurations
- Implement proper error handling
- Add input validation
- Set up proper CORS for production

## 🐛 Troubleshooting

**MongoDB Connection Error:**
- Ensure MongoDB is running: `net start MongoDB`
- Check connection string in .env
- Verify MongoDB is accessible at localhost:27017

**Port Already in Use:**
- Change PORT in .env file
- Kill existing process: `netstat -ano | findstr :5000`

**CORS Issues:**
- Check CLIENT_URL in backend .env
- Verify frontend is running on correct port

Happy Coding! 🎉
