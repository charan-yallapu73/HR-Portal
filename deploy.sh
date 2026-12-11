#!/bin/bash

# HR Portal Deployment Script
# Usage: ./deploy.sh [environment]
# Environments: development (default), staging, production

set -e

ENVIRONMENT=${1:-development}
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🚀 Deploying HR Portal - Environment: $ENVIRONMENT"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check prerequisites
check_prerequisites() {
    echo -e "${YELLOW}📋 Checking prerequisites...${NC}"

    if ! command -v docker &> /dev/null; then
        echo -e "${RED}❌ Docker is not installed${NC}"
        exit 1
    fi

    if ! command -v docker-compose &> /dev/null; then
        echo -e "${RED}❌ Docker Compose is not installed${NC}"
        exit 1
    fi

    echo -e "${GREEN}✅ Prerequisites satisfied${NC}"
}

# Load environment variables
load_env() {
    echo -e "${YELLOW}📦 Loading environment variables...${NC}"

    if [ "$ENVIRONMENT" = "production" ]; then
        if [ ! -f "$PROJECT_DIR/.env" ]; then
            echo -e "${RED}❌ .env file not found for production${NC}"
            echo "Please copy .env.production.example to .env and fill in your values"
            exit 1
        fi
        source "$PROJECT_DIR/.env"
    elif [ "$ENVIRONMENT" = "staging" ]; then
        if [ ! -f "$PROJECT_DIR/.env.staging" ]; then
            echo -e "${RED}❌ .env.staging file not found${NC}"
            exit 1
        fi
        source "$PROJECT_DIR/.env.staging"
    else
        # Development - use defaults
        export DOMAIN=localhost
        export DB_PASSWORD=postgres
        export JWT_SECRET=hr-portal-super-secret-jwt-key-change-in-production-min-32-chars
        export SMTP_HOST=smtp.gmail.com
        export SMTP_USER=
        export SMTP_PASS=
    fi

    echo -e "${GREEN}✅ Environment loaded${NC}"
}

# Build and start services
deploy() {
    echo -e "${YELLOW}🔨 Building and starting services...${NC}"

    cd "$PROJECT_DIR"

    if [ "$ENVIRONMENT" = "production" ]; then
        docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
    else
        docker-compose up -d --build
    fi

    echo -e "${GREEN}✅ Services started${NC}"
}

# Wait for services to be healthy
wait_for_health() {
    echo -e "${YELLOW}⏳ Waiting for services to be healthy...${NC}"

    # Wait for database
    echo "Waiting for database..."
    until docker-compose exec -T postgres pg_isready -U postgres > /dev/null 2>&1; do
        sleep 2
    done

    # Wait for backend
    echo "Waiting for backend..."
    until curl -s http://localhost:3001/health > /dev/null 2>&1; do
        sleep 2
    done

    # Wait for frontend
    echo "Waiting for frontend..."
    until curl -s http://localhost:3000 > /dev/null 2>&1; do
        sleep 2
    done

    echo -e "${GREEN}✅ All services healthy${NC}"
}

# Run database migrations
run_migrations() {
    echo -e "${YELLOW}🗄 Running database migrations...${NC}"

    docker-compose exec -T backend npx prisma migrate deploy

    echo -e "${GREEN}✅ Migrations complete${NC}"
}

# Seed database (optional)
seed_database() {
    if [ "$ENVIRONMENT" = "development" ]; then
        read -p "Seed database with sample data? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            echo -e "${YELLOW}🌱 Seeding database...${NC}"
            docker-compose exec -T backend npm run prisma:seed
            echo -e "${GREEN}✅ Database seeded${NC}"
        fi
    fi
}

# Display access information
show_access_info() {
    echo -e "${GREEN}"
    echo "╔══════════════════════════════════════════════════════════════╗"
    echo "║                    🎉 Deployment Complete!                    ║"
    echo "╚══════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"

    if [ "$ENVIRONMENT" = "production" ]; then
        echo -e "🌐 Frontend: ${GREEN}https://$DOMAIN${NC}"
        echo -e "🔌 Backend API: ${GREEN}https://$DOMAIN/api${NC}"
    else
        echo -e "🌐 Frontend: ${GREEN}http://localhost:3000${NC}"
        echo -e "🔌 Backend API: ${GREEN}http://localhost:3001/api${NC}"
        echo -e "🏥 Health Check: ${GREEN}http://localhost:3001/health${NC}"
    fi

    echo ""
    echo -e "${YELLOW}📋 Default Login Credentials:${NC}"
    echo "  Super Admin: admin@company.com / admin123"
    echo "  HR Admin: hr@company.com / admin123"
    echo "  Employee: amit.patel@company.com / admin123"
    echo ""
    echo -e "${YELLOW}📝 Useful Commands:${NC}"
    echo "  View logs: docker-compose logs -f [service]"
    echo "  Stop: docker-compose down"
    echo "  Restart: docker-compose restart"
    echo "  Backup DB: docker-compose exec postgres pg_dump -U postgres hr_portal > backup.sql"
}

# Main execution
main() {
    check_prerequisites
    load_env
    deploy
    wait_for_health
    run_migrations
    seed_database
    show_access_info
}

main