$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "================================================" -ForegroundColor Cyan
Write-Host "  正在推送代码到 GitHub (zdw178/smart-standard-workbench)" -ForegroundColor Cyan
Write-Host "================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "[1/2] 跳过失效旧代理并连接 GitHub..." -ForegroundColor Yellow
Write-Host "      如弹出 GitHub 登录授权窗口，请点击 Authorize 完成登录。" -ForegroundColor Gray
Write-Host ""

git -c http.proxy= -c https.proxy= push -u origin main

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "================================================" -ForegroundColor Green
    Write-Host "  推送成功！Vercel 将在 30 秒内自动构建并上线：" -ForegroundColor Green
    Write-Host "  https://smart-standard-workbench.vercel.app" -ForegroundColor Green
    Write-Host "================================================" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "[失败] 推送未完成 (退出码 $LASTEXITCODE)，请将上方信息截图发给助手排查。" -ForegroundColor Red
}

Write-Host ""
Read-Host "按回车键关闭窗口"
