# ☕ Chai POS - Complete Setup Guide

## 🎉 System Overview

Chai POS is a **complete restaurant management system** with:
- ✅ **User Authentication** (Login/Signup)
- ✅ **POS Interface** (Orders, Payments, Receipts)
- ✅ **Subscription Plans** (Free/Basic/Pro/Premium)
- ✅ **Admin Dashboard** (Analytics, Reports)
- ✅ **Offline Mode** (PWA with Service Worker)
- ✅ **Demo Mode** (No authentication required)

---

## 🚀 Getting Started

### Option 1: Using Demo Mode (Recommended for Testing)

1. **Open the app:**
   - Go to: `http://localhost:3000/login.html`
   - Click **"Continue as Guest (Demo)"**
   - You'll be redirected to the POS page automatically

2. **No login required - Just start using!**
   - You're on the Free plan
   - Can upgrade to other plans from pricing page
   - All data saved locally

### Option 2: Create an Account

1. **Sign Up:**
   - Click **"Create Account"** on login page
   - Enter Store Name, Email, Password
   - Click **"Create Account"**

2. **Login:**
   - Use your email and password
   - Click **"Login"**
   - You're in!

### Option 3: Use Demo Account

- **Email:** `demo@chai.com`
- **Password:** `demo123`

---

## 📱 Using the POS System

### Main POS Page (`/POS.html`)

**Features:**
- 📋 Menu management (add/remove items)
- 🛒 Shopping cart (add/remove items)
- 💳 Order processing (complete orders)
- 📝 Receipt printing
- 📊 Daily totals and reports
- 💾 Data backup/restore
- ⚙️ Settings (Supabase, Menu management)

**How to Use:**
1. Click menu items to add to cart
2. Adjust quantities with +/- buttons
3. Click "Complete Order" to finalize
4. Print receipt or save

### Pricing Page (`/pricing.html`)

**Features:**
- 📊 4-tier subscription plans (Free/Basic/Pro/Premium)
- 💰 Annual vs Monthly billing
- ✅ Feature comparison matrix
- 📈 ROI calculator
- 🎯 Upgrade flow

**How to Upgrade:**
1. Click pricing icon (📄) in POS header
2. Select desired plan
3. Click "Choose Plan"
4. Complete payment (demo: just click OK)
5. Plan updates immediately

### Admin Dashboard (`/admin-dashboard.html`)

**Features:**
- 📊 Subscription management
- 👥 Customer analytics
- 💰 Payment history
- 🏪 Store settings

---

## 🔐 Authentication System

### How It Works

**Backend:** Node.js + Express  
**Database:** Browser localStorage (no external DB required)  
**Authentication:** Simple token-based system

### User Data Storage

All user accounts are stored in browser localStorage:
```javascript
{
  "user_email@example.com": {
    "id": "user_xxx",
    "storeName": "My Tea Shop",
    "email": "user@example.com",
    "password": "hashed_password",
    "plan": "basic",
    "createdAt": "2025-11-15T..."
  }
}
```

### Session Management

- Login creates a session token
- Token stored in localStorage
- Used for authenticated API calls
- Auto-login on page refresh

---

## 📊 Subscription Plans

### Free Plan
- ✓ Basic POS
- ✓ Receipt Printing
- ✓ 7-Day Order History
- ✓ Offline Mode
- ₹0/month

### Basic Plan
- All Free features +
- ✓ Cloud Sync
- ✓ Customer Management
- ✓ Advanced Reports
- ₹299/month

### Pro Plan
- All Basic features +
- ✓ Multi-Location
- ✓ Staff Management
- ✓ API Access
- ✓ Inventory Tracking
- ₹999/month

### Premium Plan
- All Pro features +
- ✓ Loyalty Program
- ✓ Priority Support
- ✓ Unlimited Locations
- ✓ Custom Integrations
- ₹2,999/month

---

## 🛠️ Backend API Endpoints

### Authentication
```
POST /api/auth/login
  Body: { email, password }
  Response: { success, token }
```

### Subscriptions
```
GET /api/subscription/verify
  Response: { valid, plan, status }

POST /api/payment/process
  Body: { amount, plan, currency }
  Response: { orderId, success }
```

### Data Sync
```
POST /api/sync/backup
  Body: { data }
  Response: { success, timestamp }

GET /api/sync/restore
  Response: { data }
```

### Health Check
```
GET /api/health
  Response: { status, version, environment }
```

---

## 🌐 Deployment Options

### Option 1: Heroku (Free)
```bash
# Install Heroku CLI
heroku create chai-pos-app
git push heroku main
heroku open
```

### Option 2: Railway.app
```bash
# Install Railway CLI
railway up
# Automatically deploys to railway.app
```

### Option 3: Vercel
```bash
# Install Vercel CLI
vercel
# Hosted on vercel domain
```

### Option 4: Self-Hosted (VPS)
```bash
# On your server
npm install
npm start
# Access at your-domain.com
```

---

## 🔧 Configuration

### Environment Variables (`.env`)

```env
# Server
PORT=3000
NODE_ENV=development

# Supabase (Optional for real database)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-key

# Razorpay (Optional for real payments)
RAZORPAY_KEY_ID=key_live_xxxxx
RAZORPAY_KEY_SECRET=secret_live_xxxxx

# Features
ENABLE_OFFLINE_MODE=true
ENABLE_PWA=true
ENABLE_PUSH_NOTIFICATIONS=true
```

---

## 📱 Features Explained

### 1. Offline Mode (PWA)
- **Works without internet**
- Service Worker caches app files
- Background sync for orders
- Push notifications

### 2. Feature Gating
- Different features for different plans
- Automatically enforced per user plan
- UI elements disabled for free users
- Upgrade prompts show what's needed

### 3. Data Backup
- **Export:** Save data as JSON file
- **Import:** Restore from backup file
- **Cloud Sync:** (Coming with Supabase setup)

### 4. Analytics
- Daily revenue tracking
- Order count and averages
- Best-selling items
- Date range reporting

---

## 🐛 Troubleshooting

### Problem: Login page not appearing
**Solution:** 
- Ensure server is running: `npm start`
- Clear browser cache (Ctrl+Shift+Delete)
- Check if port 3000 is in use

### Problem: POS page not loading
**Solution:**
- Refresh browser (F5)
- Check browser console for errors (F12)
- Try demo mode first
- Clear localStorage if needed

### Problem: Plan not upgrading
**Solution:**
- Check browser console for errors
- Try again with demo account
- Ensure JavaScript is enabled
- Check if localStorage is enabled

### Problem: Can't print receipts
**Solution:**
- Enable pop-ups for localhost
- Use browser's Print function (Ctrl+P)
- Check printer is connected

---

## 📞 Support

### For Issues:
1. Check console (F12) for error messages
2. Try demo mode to verify system works
3. Clear browser data and retry
4. Check that all services are running

### For Features:
- Submit requests via GitHub issues
- Email: support@chaipos.com

---

## 🚀 Next Steps (Production Ready)

1. **Setup Supabase:**
   - Create account at supabase.com
   - Create project
   - Run SUPABASE_SETUP.sql to create tables
   - Add credentials to .env

2. **Setup Razorpay:**
   - Get test keys from razorpay.com
   - Add to .env
   - Test payments in demo mode
   - Switch to live keys for production

3. **Deploy:**
   - Choose deployment platform (Heroku/Railway/Vercel)
   - Set environment variables
   - Deploy and test

4. **Monitor:**
   - Setup error logging
   - Monitor server health
   - Track usage analytics

---

## 📝 Demo Account

**Email:** demo@chai.com  
**Password:** demo123  
**Plan:** Free  

Use this to explore all features!

---

## 🎯 Quick Links

- **POS Page:** http://localhost:3000/POS.html
- **Pricing:** http://localhost:3000/pricing.html
- **Admin:** http://localhost:3000/admin-dashboard.html
- **Login:** http://localhost:3000/login.html
- **API Health:** http://localhost:3000/api/health

---

## ✨ Features Summary

| Feature | Free | Basic | Pro | Premium |
|---------|------|-------|-----|---------|
| POS Interface | ✓ | ✓ | ✓ | ✓ |
| Receipt Printing | ✓ | ✓ | ✓ | ✓ |
| Order History | 7 days | 90 days | Unlimited | Unlimited |
| Cloud Sync | ✗ | ✓ | ✓ | ✓ |
| Customer Mgmt | ✗ | ✓ | ✓ | ✓ |
| Multi-Location | ✗ | ✗ | ✓ | ✓ |
| Staff Mgmt | ✗ | ✗ | ✓ | ✓ |
| Loyalty Program | ✗ | ✗ | ✗ | ✓ |
| Priority Support | ✗ | ✗ | ✗ | ✓ |

---

## 📄 License

Built with ☕ for Tea Shop Owners

Happy Selling! 🎉
