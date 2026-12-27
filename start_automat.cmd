@echo off
setlocal enabledelayedexpansion

echo [Automat] Sprawdzam wymagania...

:: Check g++
where g++ >nul 2>&1
if %errorlevel% neq 0 (
    echo [Automat] Instalujemy g++ przez winget...
    winget install llvm || echo [Automat] Nie mozna zainstalowac g++
)

:: Check ffmpeg
where ffmpeg >nul 2>&1
if %errorlevel% neq 0 (
    echo [Automat] Instalujemy ffmpeg przez winget...
    winget install ffmpeg || echo [Automat] Nie mozna zainstalowac ffmpeg
)

:: Paths
set GUIDE_DIR=%USERPROFILE%\Desktop\SOCIALMEDIA\higgsfield-motion-guide
set FILMS_DIR=%GUIDE_DIR%\films
set DOWNLOADS_DIR=%USERPROFILE%\Downloads

if not exist "%FILMS_DIR%" mkdir "%FILMS_DIR%"

echo [Automat] Pilnuję folderu %DOWNLOADS_DIR% na pliki rolka*.shots
echo [Automat] Uruchom ten skrypt raz przed praca.

:loop
for %%f in ("%DOWNLOADS_DIR%\rolka*.shots") do (
    set SHOTS_FILE=%%f
    echo [Automat] Znaleziono nowy plik: !SHOTS_FILE!
    copy "!SHOTS_FILE!" "%FILMS_DIR%\" >nul
    echo [Automat] Kopiowane do %FILMS_DIR%\
    cd /d "%GUIDE_DIR%"
    call make_guide.cmd "%FILMS_DIR%\%%~nxf"
    if exist "%FILMS_DIR%\%%~nf\guide.mp4" (
        echo [Automat] Otwieram guide.mp4
        start "" "%FILMS_DIR%\%%~nf\guide.mp4"
    )
    del "!SHOTS_FILE!"
)
timeout /t 3 >nul
goto loop