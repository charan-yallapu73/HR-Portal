# Deploying HR Portal to Render

This guide covers deploying the HR Portal to [Render](https://render.com) using their Blueprint feature or manual setup.

## Option 1: Render Blueprint (Recommended - One Click Deploy)

### Prerequisites
- GitHub account
- Render account (free tier works for testing)

### Steps

1. **Push to GitHub**
   ```bash
   cd hr-portal
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/hr-portal.git
   git push -u origin main
   ```

2. **Deploy via Blueprint**
   - Go to [Render Dashboard](https://dashboard.render.com)
   - Click **New** → **Blueprint**
   - Connect your GitHub repository
   - Render will detect `render.yaml` and show the services to create
   - Click **Apply** to deploy all services

3. **Configure Environment Variables**
   After deployment, go to each service and add these environment variables:

   **Backend Service:**
   - `JWT_SECRET` - Generate a secure 32+ character string
   - `SMTP_HOST` - Your SMTP host (e.g., smtp.gmail.com)
   - `SMTP_PORT` - 587
   - `SMTP_USER` - Your email
   - `SMTP_PASS` - Your app password
   - `EMAIL_FROM` - "HR Portal <noreply@yourdomain.com>"

   **Frontend Service:**
   - `NEXT_PUBLIC_API_URL` - Should auto-populate from backend URL

4. **Run Database Migrations**
   - Go to Backend service → **Shell**
   - Run: `npx prisma migrate deploy`
   - (Optional) Run seed: `npm run prisma:seed`

5. **Access Your App**
   - Frontend: `https://hr-portal-frontend.onrender.com`
   - Backend: `https://hr-portal-backend.onrender.com/api`

---

## Option 2: Manual Render Setup

### 1. Create PostgreSQL Database
- Dashboard → **New** → **PostgreSQL**
- Name: `hr-portal-db`
- Plan: Starter (or higher for production)
- Region: Choose closest to users
- Note the **Internal Connection String**

### 2. Create Backend Web Service
- Dashboard → **New** → **Web Service**
- Connect GitHub repo
- Settings:
  - **Name**: `hr-portal-backend`
  - **Runtime**: `Docker`
  - **Dockerfile Path**: `./backend/Dockerfile`
  - **Docker Context**: `./backend`
  - **Plan**: Starter
  - **Region**: Same as database

**Environment Variables:**
```
DATABASE_URL=<Internal Connection String from database>
PORT=3001
NODE_ENV=production
JWT_SECRET=<generate secure 32+ char string>
JWT_EXPIRES_IN=7d
STORAGE_PROVIDER=local
FRONTEND_URL=https://hr-portal-frontend.onrender.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM=HR Portal <noreply@yourdomain.com>
```

**Health Check Path**: `/health`

### 3. Create Frontend Web Service
- Dashboard → **New** → **Web Service**
- Connect same GitHub repo
- Settings:
  - **Name**: `hr-portal-frontend`
  - **Runtime**: `Docker`
  - **Dockerfile Path**: `./frontend/Dockerfile`
  - **Docker Context**: `./frontend`
  - **Plan**: Starter
  - **Region**: Same as backend

**Environment Variables:**
```
NEXT_PUBLIC_API_URL=https://hr-portal-backend.onrender.com/api
NODE_ENV=production
```

**Health Check Path**: `/`

### 4. Deploy and Initialize
- Click **Create Web Service** for both
- Wait for builds to complete
- Go to Backend → **Shell** → Run migrations:
  ```bash
  npx prisma migrate deploy
  npm run prisma:seed  # optional
  ```

---

## Option 3: Using render.yaml (Infrastructure as Code)

The `render.yaml` file in the repo defines all services. You can:

1. **Via Dashboard**: New → Blueprint → Select repo
2. **Via CLI** (if you have render CLI):
   ```bash
   render blueprint launch
   ```

---

## Important Notes for Render

### Free Tier Limitations
- **Spins down after 15 min inactivity** (cold start ~30-60s)
- **PostgreSQL**: 90-day expiration on free tier
- **No custom domains** on free tier
- **Limited build minutes**: 500/month

### Production Recommendations
- Upgrade to **Starter** plan ($7/mo per service)
- Use **Managed PostgreSQL** ($15/mo)
- Add **Custom Domain** in service settings
- Enable **Auto-Deploy** on main branch

### Environment Variables Security
- Never commit `.env` files
- Use Render's **Environment Variable Groups** for shared vars
- Generate `JWT_SECRET` using: `openssl rand -base64 32`

### Database Migrations on Deploy
Add to backend's **Build Command**:
```bash
npm ci && npx prisma generate && npm run build && npx prisma migrate deploy
```

Or use a **Pre-Deploy Command** in Render settings.

---

## Troubleshooting

### Build Fails
- Check build logs in Render dashboard
- Ensure `package-lock.json` is committed
- Verify Node version (20+) in Dockerfile

### Database Connection Issues
- Use **Internal Connection String** (not external)
- Check database and backend are in same region
- Verify `DATABASE_URL` format: `postgresql://user:pass@host:port/db`

### Frontend Can't Reach Backend
- Ensure `NEXT_PUBLIC_API_URL` uses backend's **onrender.com** URL
- Check CORS settings in backend (should allow frontend origin)
- Verify both services deployed successfully

### Cold Start Delays
- Upgrade to paid plan to disable spin-down
- Or use a cron job to ping `/health` every 10 min

---

## Cost Estimation (Monthly)

| Service | Free Tier | Starter | Standard |
|---------|-----------|---------|----------|
| PostgreSQL | 90-day trial | $15 | $50 |
| Backend Web | Spins down | $7 | $25 |
| Frontend Web | Spins down | $7 | $25 |
| **Total** | **$0** | **$29** | **$100** |

---

## Useful Commands

```bash
# View logs
render logs hr-portal-backend --tail 100

# Open shell
render shell hr-portal-backend

# Deploy manually
render deploy hr-portal-backend

# List services
render services list
```

---

## Support

- [Render Docs](https://render.com/docs)
- [Render Community](https://community.render.com)
- [HR Portal Issues](https://github.com/YOUR_USERNAME/hr-portal/issues)