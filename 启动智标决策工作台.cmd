@echo off
chcp 65001 >nul
title 智标决策工作台
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start.ps1"
pause
