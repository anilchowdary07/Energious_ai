#!/usr/bin/env pwsh
# Energenious AI — Backend Startup Script
# Usage: .\start_backend.ps1

$ErrorActionPreference = "Stop"
$BackendDir = $PSScriptRoot

Write-Host "=== Energenious AI Backend ===" -ForegroundColor Cyan

# Create virtual environment if it doesn't exist
if (-not (Test-Path "$BackendDir\venv")) {
    Write-Host "Creating Python virtual environment..." -ForegroundColor Yellow
    python -m venv "$BackendDir\venv"
}

# Activate virtual environment
& "$BackendDir\venv\Scripts\Activate.ps1"

# Install core dependencies if needed
$pip = "$BackendDir\venv\Scripts\python.exe"
Write-Host "Installing core dependencies..." -ForegroundColor Yellow
& $pip -m pip install --timeout 120 -r "$BackendDir\requirements.txt" -q

# Copy .env if needed
if (-not (Test-Path "$BackendDir\.env")) {
    Copy-Item "$BackendDir\.env.example" "$BackendDir\.env"
    Write-Host ".env file created from .env.example" -ForegroundColor Green
}

Write-Host "`nStarting FastAPI server on http://localhost:8000 ..." -ForegroundColor Green
Write-Host "API docs available at: http://localhost:8000/docs" -ForegroundColor Cyan
Write-Host "Press Ctrl+C to stop`n" -ForegroundColor Gray

& $pip -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
