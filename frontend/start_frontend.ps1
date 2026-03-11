#!/usr/bin/env pwsh
# Energenious AI — Frontend Startup Script
# Requires Node.js 18+
# Usage: .\start_frontend.ps1

$FrontendDir = $PSScriptRoot

Write-Host "=== Energenious AI Frontend ===" -ForegroundColor Cyan

Set-Location $FrontendDir

# Install if node_modules missing
if (-not (Test-Path "$FrontendDir\node_modules")) {
    Write-Host "Installing npm packages..." -ForegroundColor Yellow
    npm install
}

Write-Host "`nStarting Vite dev server at http://localhost:5173 ..." -ForegroundColor Green
Write-Host "Make sure the backend is running on port 8000`n" -ForegroundColor Gray

npm run dev
