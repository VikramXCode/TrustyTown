# 🚀 Trusty Town

A modern service provider platform connecting users with local service professionals.

## 📁 Project Structure

```
trusty-town/
├── frontend/          # React + TypeScript + Vite
│   ├── src/
│   ├── public/
│   └── package.json
├── backend/           # Node.js + Express + MongoDB
│   ├── server/
│   ├── .env
│   └── package.json
└── package.json       # Root package for running both
```

## 🚀 Quick Start

### Prerequisites
- Node.js (v18 or higher)
- MongoDB (running on localhost:27017)
- npm or yarn

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/VikramXCode/trusty-town-app.git
cd trusty-town-app
```

2. **Install dependencies for both frontend and backend**
```bash
npm run install:all
```

3. **Configure environment variables**

Backend (.env in `backend/` folder):
```env
MONGODB_URI=mongodb://localhost:27017/trusty-town
PORT=5000
NODE_ENV=development
JWT_SECRET=your-super-secret-jwt-key
CLIENT_URL=http://localhost:5173
```

Frontend (.env.local in `frontend/` folder):
```env
VITE_API_URL=http://localhost:5000/api
```

4. **Start MongoDB**
```bash
# Windows
net start MongoDB

# Or manually
mongod
```

5. **Run the application**
```bash
# Run both frontend and backend
npm run dev

# Or run separately
npm run dev:frontend  # Frontend only
npm run dev:backend   # Backend only
```

## 📡 Access Points

- **Frontend:** http://localhost:5173
- **Backend API:** http://localhost:5000/api
- **API Health:** http://localhost:5000/api/health

## 🛠️ Tech Stack

### Frontend
- React 18
- TypeScript
- Vite
- TailwindCSS
- shadcn/ui
- React Router
- React Query
- Axios

### Backend
- Node.js
- Express.js
- MongoDB with Mongoose
- JWT Authentication
- bcrypt for password hashing

## 📚 Documentation

- [Frontend Documentation](./frontend/README.md)
- [Backend API Documentation](./backend/README.md)

## 🔧 Available Scripts

```bash
npm run install:all    # Install all dependencies
npm run dev            # Run both frontend and backend
npm run dev:frontend   # Run frontend only
npm run dev:backend    # Run backend only
npm run build          # Build frontend for production
npm run start:backend  # Start backend in production mode
```

## 🌟 Features

- 🔐 User authentication (JWT)
- 👥 User roles (User, Provider, Admin)
- 🔍 Service provider search and filtering
- 📅 Booking management
- ⭐ Rating and review system
- 🔔 Notifications
- 📱 Responsive design
- 🎨 Modern UI with shadcn/ui

## 📝 License

MIT

## 👤 Author

VikramXCode

---

Made with ❤️ for connecting service providers with customers
