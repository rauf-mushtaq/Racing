@echo off
rem Sunset City on Unreal Engine 5, for Windows: double-click this file. That is all.
rem The city is Epic's free City Sample; Sunset City's game (police, wanted stars, a pistol, hold-ups, ray-traced graphics) goes on top.
rem The first time, it installs what is needed (Windows asks you to say Yes; Unreal Engine and City Sample come through the Epic Games
rem Launcher, which needs you to sign in and click a few things: the window says what), builds the game and puts a "Sunset City" icon on
rem the desktop. After that, the icon (or this file) starts the game, fetching any new version of Sunset City's part first.
rem If City Sample is somewhere it is not found, drag its .uproject file onto this file.
rem If a step goes wrong, it puts "Sunset City - send this to Claude.txt" on the desktop: paste that into the chat, then double-click again.
rem The work is done by tools\SunsetCity.ps1, which this downloads fresh each time so that fixes arrive by themselves.
setlocal
title Sunset City
if not defined SC_HOME set "SC_HOME=%SystemDrive%\SunsetCity"
if not exist "%SC_HOME%" mkdir "%SC_HOME%" 2>nul
(type nul > "%SC_HOME%\.write-test") 2>nul || set "SC_HOME=%PUBLIC%\SunsetCity"
if not exist "%SC_HOME%" mkdir "%SC_HOME%" 2>nul
(type nul > "%SC_HOME%\.write-test") 2>nul || set "SC_HOME=%LOCALAPPDATA%\SunsetCity"
if not exist "%SC_HOME%" mkdir "%SC_HOME%"
del "%SC_HOME%\.write-test" 2>nul
if not defined SC_REF set "SC_REF=main"
set "PS1=%SC_HOME%\SunsetCity.ps1"
echo Sunset City: checking for a new version ...
if defined SC_SOURCE_DIR (
  copy /y "%SC_SOURCE_DIR%\unreal\tools\SunsetCity.ps1" "%PS1%" >nul
) else (
  curl.exe -sSfL --retry 2 --connect-timeout 20 -o "%PS1%.download" "https://raw.githubusercontent.com/rauf-mushtaq/sunset.city/%SC_REF%/unreal/tools/SunsetCity.ps1" && move /y "%PS1%.download" "%PS1%" >nul
)
if not exist "%PS1%" (
  echo.
  echo Could not download Sunset City. Is this PC connected to the internet?
  if not defined SC_UNATTENDED pause
  exit /b 1
)
if /i not "%~f0"=="%SC_HOME%\SunsetCity.bat" copy /y "%~f0" "%SC_HOME%\SunsetCity.bat" >nul
set "SC_ARGS="
if not "%~1"=="" if exist "%~1" set SC_ARGS=-Project "%~f1"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%PS1%" -Launcher "%SC_HOME%\SunsetCity.bat" %SC_ARGS%
set "RC=%errorlevel%"
if not "%RC%"=="0" if not defined SC_UNATTENDED pause
exit /b %RC%
