$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$Port = 8890
if (Test-Path (Join-Path $Root '.env')) {
    $portLine = Get-Content (Join-Path $Root '.env') | Where-Object { $_ -match '^PORT=\d+' } | Select-Object -First 1
    if ($portLine) {
        $Port = [int]($portLine -replace '^PORT=', '')
    }
}

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  智标决策工作台 · 启动中 (Port: $Port)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

# 自动清理旧端口占用进程（仅清理占用目标端口的 node.exe，避免旧版残留）
$conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($conns) {
    foreach ($c in $conns) {
        $proc = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
        if ($proc -and $proc.ProcessName -eq 'node') {
            Write-Host "[清理] 检测到旧版后台进程 (PID=$($proc.Id))，正在重启以加载最新版本..." -ForegroundColor Yellow
            Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
            Start-Sleep -Milliseconds 600
        }
    }
}

if (-not (Test-Path (Join-Path $Root 'dist\index.html'))) {
    Write-Host "[构建] 首次启动正在构建前端静态资源..." -ForegroundColor Yellow
    npm run build
}

$Url = "http://127.0.0.1:$Port"
Write-Host "[服务] 启动工作台服务：$Url" -ForegroundColor Green

# 延迟 1.5 秒在后台打开默认浏览器
Start-Job -ScriptBlock {
    param($targetUrl)
    for ($i = 0; $i -lt 20; $i++) {
        Start-Sleep -Milliseconds 300
        try {
            $r = Invoke-WebRequest -Uri "$targetUrl/api/health" -UseBasicParsing -TimeoutSec 2
            if ($r.StatusCode -eq 200) {
                Start-Process $targetUrl
                break
            }
        } catch {}
    }
} -ArgumentList $Url | Out-Null

Write-Host "[提示] 关闭此窗口即可完全停止工作台服务，不会在后台残留旧进程。" -ForegroundColor Gray
node server/index.mjs
