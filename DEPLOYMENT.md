# HR Portal Deployment Guide

This guide covers deploying the HR Portal application using Docker Compose for production environments.

## Prerequisites

- Docker 24+
- Docker Compose 2+
- 2GB+ RAM available
- Domain name (for production HTTPS)

## Quick Deployment (Development/Staging)

### 1. Clone and Configure

```bash
cd hr-portal

# Copy environment examples
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

### 2. Configure Environment Variables

Edit `backend/.env` with production values:

```env
# Database (uses internal Docker network)
DATABASE_URL="postgresql://postgres:postgres@postgres:5432/hr_portal"

# Server
PORT=3001
NODE_ENV=production

# JWT - MUST CHANGE IN PRODUCTION!
JWT_SECRET="your-very-long-secure-random-string-min-32-chars"
JWT_EXPIRES_IN="7d"

# File Storage
STORAGE_PROVIDER="local"

# Email (configure for production)
SMTP_HOST="smtp.gmail.com"
SMTP_PORT=587
SMTP_USER="your-email@gmail.com"
SMTP_PASS="your-app-password"
EMAIL_FROM="HR Portal <noreply@yourdomain.com>"

# Frontend URL (your domain)
FRONTEND_URL="https://yourdomain.com"
```

Edit `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=https://yourdomain.com/api
```

### 3. Deploy with Docker Compose

```bash
# Build and start all services
docker-compose up -d --build

# Check status
docker-compose ps

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### 4. Initialize Database

```bash
# Run migrations
docker-compose exec backend npx prisma migrate deploy

# Seed initial data (optional)
docker-compose exec backend npm run prisma:seed
```

### 5. Access Application

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001/api
- Health Check: http://localhost:3001/health

## Production Deployment with HTTPS

### Using Nginx Reverse Proxy

Create `nginx.conf`:

```nginx
events {
    worker_connections 1024;
}

http {
    upstream frontend {
        server frontend:3000;
    }

    upstream backend {
        server backend:3001;
    }

    server {
        listen 80;
        server_name yourdomain.com www.yourdomain.com;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name yourdomain.com www.yourdomain.com;

        ssl_certificate /etc/nginx/ssl/fullchain.pem;
        ssl_certificate_key /etc/nginx/ssl/privkey.pem;

        # Frontend
        location / {
            proxy_pass http://frontend;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_cache_bypass $http_upgrade;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Backend API
        location /api/ {
            proxy_pass http://backend;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Health check
        location /health {
            proxy_pass http://backend/health;
        }
    }
}
```

### Using Let's Encrypt (Certbot)

```bash
# Install certbot
sudo apt-get update && sudo apt-get install certbot

# Get certificate
sudo certbot certonly --standalone -d yourdomain.com -d www.yourdomain.com

# Copy to nginx location
sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem ./ssl/
sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem ./ssl/
```

### Production Docker Compose Override

Create `docker-compose.prod.yml`:

```yaml
version: '3.8'

services:
  postgres:
    environment:
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./backups:/backups

  backend:
    environment:
      DATABASE_URL: postgresql://postgres:${DB_PASSWORD}@postgres:5432/hr_portal
      JWT_SECRET: ${JWT_SECRET}
      SMTP_HOST: ${SMTP_HOST}
      SMTP_USER: ${SMTP_USER}
      SMTP_PASS: ${SMTP_PASS}
      FRONTEND_URL: https://${DOMAIN}
    deploy:
      resources:
        limits:
          memory: 512M
        reservations:
          memory: 256M

  frontend:
    environment:
      NEXT_PUBLIC_API_URL: https://${DOMAIN}/api
    deploy:
      resources:
        limits:
          memory: 512M
        reservations:
          memory: 256M

  nginx:
    image: nginx:alpine
    container_name: hr-portal-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/etc/nginx/ssl:ro
    depends_on:
      - frontend
      - backend
    restart: unless-stopped

volumes:
  postgres_data:
```

Deploy with:
```bash
export DOMAIN=yourdomain.com
export DB_PASSWORD=secure-random-password
export JWT_SECRET=your-very-long-secure-random-string-min-32-chars
export SMTP_HOST=smtp.gmail.com
export SMTP_USER=your-email@gmail.com
export SMTP_PASS=your-app-password

docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

## Cloud Deployment Options

### AWS (ECS/Fargate)

1. Push images to ECR:
```bash
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <account>.dkr.ecr.us-east-1.amazonaws.com

docker tag hr-portal-backend <account>.dkr.ecr.us-east-1.amazonaws.com/hr-portal-backend:latest
docker tag hr-portal-frontend <account>.dkr.ecr.us-east-1.amazonaws.com/hr-portal-frontend:latest

docker push <account>.dkr.ecr.us-east-1.amazonaws.com/hr-portal-backend:latest
docker push <account>.dkr.ecr.us-east-1.amazonaws.com/hr-portal-frontend:latest
```

2. Create ECS services with RDS PostgreSQL and ALB

### Google Cloud (Cloud Run)

```bash
# Build and push
gcloud builds submit --tag gcr.io/PROJECT_ID/hr-portal-backend ./backend
gcloud builds submit --tag gcr.io/PROJECT_ID/hr-portal-frontend ./frontend

# Deploy
gcloud run deploy hr-portal-backend --image gcr.io/PROJECT_ID/hr-portal-backend --platform managed --region us-central1 --allow-unauthenticated
gcloud run deploy hr-portal-frontend --image gcr.io/PROJECT_ID/hr-portal-frontend --platform managed --region us-central1 --allow-unauthenticated
```

### Azure (Container Apps)

```bash
az containerapp up --name hr-portal-backend --resource-group myRG --location eastus --image <registry>.azurecr.io/hr-portal-backend --target-port 3001
az containerapp up --name hr-portal-frontend --resource-group myRG --location eastus --image <registry>.azurecr.io/hr-portal-frontend --target-port 3000 --ingress external
```

### DigitalOcean (App Platform)

Create `.do/app.yaml`:
```yaml
name: hr-portal
services:
- name: backend
  source_dir: /backend
  github:
    repo: your-org/hr-portal
    branch: main
  run_command: npm start
  environment_slug: node-js
  instance_count: 1
  instance_size_slug: basic-xxs
  envs:
  - key: DATABASE_URL
    value: ${db.DATABASE_URL}
  - key: JWT_SECRET
    value: ${JWT_SECRET}
  - key: NODE_ENV
    value: production

- name: frontend
  source_dir: /frontend
  github:
    repo: your-org/hr-portal
    branch: main
  run_command: npm start
  environment_slug: node-js
  instance_count: 1
  instance_size_slug: basic-xxs
  envs:
  - key: NEXT_PUBLIC_API_URL
    value: https://${APP_URL}/api

databases:
- name: db
  engine: PG
  version: "16"
  size: basic-xxs
```

## Database Backup & Restore

### Backup
```bash
docker-compose exec postgres pg_dump -U postgres hr_portal > backup_$(date +%Y%m%d_%H%M%S).sql
```

### Restore
```bash
docker-compose exec -T postgres psql -U postgres hr_portal < backup_20240101_120000.sql
```

## Monitoring & Logs

### View logs
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f postgres
```

### Health checks
```bash
# Backend
curl https://yourdomain.com/health

# Database
docker-compose exec postgres pg_isready -U postgres
```

## Scaling

For horizontal scaling, use a load balancer and run multiple backend/frontend instances with a shared database and Redis for sessions.

```yaml
# docker-compose.scale.yml
services:
  backend:
    deploy:
      replicas: 3
  
  frontend:
    deploy:
      replicas: 3
```

## Security Checklist

- [ ] Change default JWT_SECRET
- [ ] Use strong database password
- [ ] Enable HTTPS with valid SSL certificate
- [ ] Configure firewall rules (only 80/443 open)
- [ ] Set up regular database backups
- [ ] Configure SMTP for email notifications
- [ ] Enable CORS for your domain only
- [ ] Set up rate limiting (nginx)
- [ ] Configure security headers (nginx)
- [ ] Regular security updates: `docker-compose pull && docker-compose up -d`

## Troubleshooting

### Backend won't start
```bash
docker-compose logs backend
# Check database connection, JWT_SECRET length
```

### Frontend shows blank page
```bash
docker-compose logs frontend
# Check NEXT_PUBLIC_API_URL matches backend URL
```

### Database connection failed
```bash
docker-compose logs postgres
docker-compose exec postgres pg_isready -U postgres
```

### Prisma migration issues
```bash
docker-compose exec backend npx prisma migrate status
docker-compose exec backend npx prisma migrate deploy
```

## Maintenance

### Update application
```bash
git pull
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

### Update dependencies
```bash
cd backend && npm update && cd ../frontend && npm update
# Rebuild images
docker-compose build --no-cache
```