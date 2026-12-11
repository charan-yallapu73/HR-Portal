#!/usr/bin/env pwsh

<#
.SYNOPSIS
    HR Portal Deployment Script for Windows PowerShell

.DESCRIPTION
    Deploys the HR Portal application using Docker Compose

.PARAMETER Environment
    Deployment environment: development (default), staging, production

.EXAMPLE
    .\deploy.ps1
    .\deploy.ps1 -Environment production
#>

param(
    [Parameter(Mandatory=$false)]
    [ValidateSet('development', 'staging', 'production')]
    [string]$Environment = 'development'
)

$PROJECT_DIR = Split-Path -Parent $MyInvocation.MyCommand.Definition

Write-Host "🚀 Deploying HR Portal - Environment: $Environment" -ForegroundColor Cyan

# Check prerequisites
function Check-Prerequisites {
    Write-Host "📋 Checking prerequisites..." -ForegroundColor Yellow

    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        Write-Host "❌ Docker is not installed" -ForegroundColor Red
        exit 1
    }

    if (-not (Get-Command docker-compose -ErrorAction SilentlyContinue)) {
        Write-Host "❌ Docker Compose is not installed" -ForegroundColor Red
        exit 1
    }

    Write-Host "✅ Prerequisites satisfied" -ForegroundColor Green
}

# Load environment variables
function Load-Environment {
    Write-Host "📦 Loading environment variables..." -ForegroundColor Yellow

    if ($Environment -eq 'production') {
        $envFile = Join-Path $PROJECT_DIR '.env'
        if (-not (Test-Path $envFile)) {
            Write-Host "❌ .env file not found for production" -ForegroundColor Red
            Write-Host "Please copy .env.production.example to .env and fill in your values"
            exit 1
        }
        # Load .env file
        Get-Content $envFile | ForEach-Object {
            if ($_ -match '^([^#=]+)=(.*)$') {
                $key = $matches[1].Trim()
                $value = $matches[2].Trim().Trim('"')
                [Environment]::SetEnvironmentVariable($key, $value, 'Process')
            }
        }
    }
    elseif ($Environment -eq 'staging') {
        $envFile = Join-Path $PROJECT_DIR '.env.staging'
        if (-not (Test-Path $envFile)) {
            Write-Host "❌ .env.staging file not found" -ForegroundColor Red
            exit 1
        }
        Get-Content $envFile | ForEach-Object {
            if ($_ -match '^([^#=]+)=(.*)$') {
                $key = $matches[1].Trim()
                $value = $matches[2].Trim().Trim('"')
                [Environment]::SetEnvironmentVariable($key, $value, 'Process')
            }
        }
    }
    else {
        # Development defaults
        $env:DOMAIN = 'localhost'
        $env:DB_PASSWORD = 'postgres'
        $env:JWT_SECRET = 'hr-portal-super-secret-jwt-key-change-in-production-min-32-chars'
        $env:SMTP_HOST = 'smtp.gmail.com'
        $env:SMTP_USER = ''
        $env:SMTP_PASS = ''
    }

    Write-Host "✅ Environment loaded" -ForegroundColor Green
}

# Build and start services
function Deploy-Services {
    Write-Host "🔨 Building and starting services..." -ForegroundColor Yellow

    Set-Location $PROJECT_DIR

    if ($Environment -eq 'production') {
        docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
    }
    else {
        docker-compose up -d --build
    }

    Write-Host "✅ Services started" -ForegroundColor Green
}

# Wait for services to be healthy
function Wait-For-Health {
    Write-Host "⏳ Waiting for services to be healthy..." -ForegroundColor Yellow

    # Wait for database
    Write-Host "Waiting for database..."
    while (-not (docker-compose exec -T postgres pg_isready -U postgres 2>$null)) {
        Start-Sleep -Seconds 2
    }

    # Wait for backend
    Write-Host "Waiting for backend..."
    while (-not (Invoke-WebRequest -Uri 'http://localhost:3001/health' -UseBasicParsing -ErrorAction SilentlyContinue)) {
        Start-Sleep -Seconds 2
    }

    # Wait for frontend
    Write-Host "Waiting for frontend..."
    while (-not (Invoke-WebRequest -Uri 'http://localhost:3000' -UseBasicParsing -ErrorAction SilentlyContinue)) {
        Start-Sleep -Seconds 2
    }

    Write-Host "✅ All services healthy" -ForegroundColor Green
}

# Run database migrations
function Run-Migrations {
    Write-Host "🗄 Running database migrations..." -ForegroundColor Yellow

    docker-compose exec -T backend npx prisma migrate deploy

    Write-Host "✅ Migrations complete" -ForegroundColor Green
}

# Seed database (development only)
function Seed-Database {
    if ($Environment -eq 'development') {
        $response = Read-Host "Seed database with sample data? (y/N)"
        if ($response -eq 'y' -or $response -eq 'Y') {
            Write-Host "🌱 Seeding database..." -ForegroundColor Yellow
            docker-compose exec -T backend npm run prisma:seed
            Write-Host "✅ Database seeded" -ForegroundColor Green
        }
    }
}

# Display access information
function Show-AccessInfo {
    Write-Host ""
    Write-Host "╔══════════════════════════════════════════════════════════════╗" -ForegroundColor Green
    Write-Host "║                    🎉 Deployment Complete!                    ║" -ForegroundColor Green
    Write-Host "╚══════════════════════════════════════════════════════════════╝" -ForegroundColor Green
    Write-Host ""

    if ($Environment -eq 'production') {
        Write-Host "🌐 Frontend: https://$($env:DOMAIN)" -ForegroundColor Green
        Write-Host "🔌 Backend API: https://$($env:DOMAIN)/api" -ForegroundColor Green
    }
    else {
        Write-Host "🌐 Frontend: http://localhost:3000" -ForegroundColor Green
        Write-Host "🔌 Backend API: http://localhost:3001/api" -ForegroundColor Green
        Write-Host "🏥 Health Check: http://localhost:3001/health" -ForegroundColor Green
    }

    Write-Host ""
    Write-Host "📋 Default Login Credentials:" -ForegroundColor Yellow
    Write-Host "  Super Admin: admin@company.com / admin123"
    Write-Host "  HR Admin: hr@company.com / admin123"
    Write-Host "  Employee: amit.patel@company.com / admin123"
    Write-Host ""
    Write-Host "📝 Useful Commands:" -ForegroundColor Yellow
    Write-Host "  View logs: docker-compose logs -f [service]"
    Write-Host "  Stop: docker-compose down"
    Write-Host "  Restart: docker-compose restart"
    Write-Host "  Backup DB: docker-compose exec postgres pg_dump -U postgres hr_portal > backup.sql"
}

# Main execution
Check-Prerequisites
Load-Environment
Deploy-Services
Wait-For-Health
Run-Migrations
Seed-Database
Show-AccessInfo