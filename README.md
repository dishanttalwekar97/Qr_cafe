# Smart QR Cafe Ordering System

A production-ready MERN application for single-cafe digital ordering.

Customers scan a table QR code, browse menu items, place orders, and track status in real time. Admin and kitchen screens receive live socket updates for fast operations.

---

## 📸 Screenshot Placeholder

> Add screenshots here:

- `docs/customer-menu.png`
- `docs/admin-dashboard.png`
- `docs/kitchen-display.png`

---

## 🧰 Tech Stack

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-Real--time-010101?logo=socket.io&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-orange)

---

## ✨ Features

- QR-based table ordering flow
- Category + search-based menu browsing
- Cart, checkout, and live order-status tracking
- Admin login with JWT auth
- Real-time new order + status updates via Socket.IO
- Kitchen display board with sound alerts and action buttons
- Menu manager with image uploads (Multer)
- Table QR generation (`qrcode`) and one-click PNG download
- Revenue + top-items analytics using Recharts
- Seed script for admin, menu, and tables

---

## 📁 Folder Structure

```text
cafe-order-system/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── pages/
│   │   │   ├── admin/
│   │   │   ├── customer/
│   │   │   └── kitchen/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── .env
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── socket/
│   ├── uploads/
│   ├── .env
│   ├── .env.example
│   ├── package.json
│   ├── seed.js
│   └── server.js
└── README.md
```

---

## 🚀 Setup Instructions

### 1) Clone and enter project

```bash
git clone <your-repo-url>
cd cafe-order-system
```

### 2) Install dependencies

```bash
cd server
npm install
cd ../client
npm install
```

### 3) Environment setup

`server/.env`

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/cafe_ordering
JWT_SECRET=your_super_secret_jwt_key_change_this
FRONTEND_URL=http://localhost:5173
NODE_ENV=development
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123
```

`client/.env`

```env
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
```

### 4) Seed database

```bash
cd server
node seed.js
```

Seed creates:

- Admin: `ADMIN_USERNAME` / `ADMIN_PASSWORD` from `server/.env`
	- Defaults to `admin` / `admin123` if env vars are not set
- 12 menu items across categories
- 3 tables with QR codes

### 5) Run backend

```bash
cd server
npm run dev
```

### 6) Run frontend

```bash
cd client
npm run dev
```

Open:

- Customer: `http://localhost:5173/table/1`
- Admin Login: `http://localhost:5173/admin/login`
- Kitchen: `http://localhost:5173/kitchen`

---

## 🔐 API Documentation

| Module | Method | Endpoint | Description | Auth |
|---|---|---|---|---|
| Auth | POST | `/api/auth/login` | Login admin | No |
| Auth | POST | `/api/auth/register` | Register first admin only | No |
| Menu | GET | `/api/menu` | Get available menu items | No |
| Menu | GET | `/api/menu/all` | Get all menu items | Yes |
| Menu | POST | `/api/menu` | Create menu item (multipart image) | Yes |
| Menu | PUT | `/api/menu/:id` | Update menu item | Yes |
| Menu | DELETE | `/api/menu/:id` | Delete menu item | Yes |
| Orders | POST | `/api/orders` | Place order | No |
| Orders | GET | `/api/orders` | Get all orders (filterable) | Yes |
| Orders | GET | `/api/orders/:id` | Get order status | No |
| Orders | PUT | `/api/orders/:id/status` | Update order status | Yes |
| Orders | GET | `/api/orders/kitchen/live` | Get placed/preparing orders | No |
| Tables | GET | `/api/tables` | Get all tables | Yes |
| Tables | POST | `/api/tables` | Create table + QR code | Yes |
| Tables | GET | `/api/tables/qrcode/:tableNumber` | Get QR as PNG | No |
| Tables | DELETE | `/api/tables/:id` | Delete table | Yes |

---

## 🔌 Socket Events

### Server emits

- `newOrder` → full order object
- `orderUpdated` → `{ orderId, status }`
- `callWaiter` → `{ tableNumber }`

### Client emits

- `callWaiter` → `{ tableNumber }`
- `joinTable` → `{ tableNumber }`
- `joinAdmin` → no payload

---

## 🎨 Design System

Dark theme is implemented globally in `client/src/index.css` with these CSS variables:

- `--bg-base: #0f172a`
- `--bg-card: #1e293b`
- `--bg-elevated: #273548`
- `--accent: #f97316`
- `--accent-soft: #fb923c`
- `--text-primary: #ffffff`
- `--text-muted: #94a3b8`
- `--border: #334155`
- `--success: #22c55e`
- `--warning: #eab308`
- `--danger: #ef4444`

Font: **Plus Jakarta Sans** (single family, light body, semibold headings, bold CTAs/prices).

---

## 📄 License

MIT
