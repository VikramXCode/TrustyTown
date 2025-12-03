# Trusty Town - Backend API

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory with the following:

```env
MONGODB_URI=mongodb://localhost:27017/trusty-town
PORT=5000
NODE_ENV=development
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
CLIENT_URL=http://localhost:5173
```

### 3. Start MongoDB
Make sure MongoDB is running on your local machine:
```bash
# Windows (if installed as service)
net start MongoDB

# Or start manually
mongod
```

### 4. Run the Application

#### Development Mode (Frontend + Backend)
```bash
npm run dev:all
```

This will start:
- Frontend (Vite): http://localhost:5173
- Backend (Express): http://localhost:5000

#### Run Backend Only
```bash
npm run server
```

#### Run Frontend Only
```bash
npm run dev
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user

### Users
- `GET /api/users/providers` - Get all providers (public)
- `GET /api/users/:id` - Get user by ID (public)
- `PUT /api/users/:id` - Update user profile (private)
- `GET /api/users` - Get all users (admin only)

### Bookings
- `POST /api/bookings` - Create a new booking (private)
- `GET /api/bookings` - Get user's bookings (private)
- `GET /api/bookings/:id` - Get booking by ID (private)
- `PUT /api/bookings/:id/status` - Update booking status (provider only)
- `PUT /api/bookings/:id/review` - Add review and rating (user only)

### Notifications
- `GET /api/notifications` - Get user's notifications (private)
- `GET /api/notifications/unread-count` - Get unread count (private)
- `PUT /api/notifications/:id/read` - Mark as read (private)
- `PUT /api/notifications/mark-all-read` - Mark all as read (private)
- `DELETE /api/notifications/:id` - Delete notification (private)

## Database Models

### User
- name, email, password, phone
- role: user | provider | admin
- Provider fields: category, shopName, address, rating, completedJobs, etc.

### Booking
- user, provider, serviceType
- scheduledTime, estimatedDuration, estimatedPrice
- status: pending | confirmed | working | completed | declined | cancelled
- address, notes, rating, review

### Notification
- user, type, title, message
- read status, relatedBooking, actionUrl

## Authentication
The API uses JWT (JSON Web Tokens) for authentication. Include the token in the Authorization header:

```
Authorization: Bearer <your_token>
```

## Error Handling
All API responses follow this format:

Success:
```json
{
  "success": true,
  "data": { ... },
  "message": "Optional message"
}
```

Error:
```json
{
  "success": false,
  "message": "Error description"
}
```
