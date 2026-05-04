@echo off
echo ============================================
echo  SR Manager — Build Standalone EXE
echo ============================================
echo.

REM Install PyInstaller if needed
pip install pyinstaller --quiet

echo Building executable... This may take 2-3 minutes.
echo.

pyinstaller ^
    --onefile ^
    --noconsole ^
    --name "SR_Manager" ^
    --add-data "ui;ui" ^
    --add-data "utils;utils" ^
    --hidden-import PyQt6.QtCore ^
    --hidden-import PyQt6.QtWidgets ^
    --hidden-import PyQt6.QtGui ^
    --hidden-import requests ^
    main.py

echo.
if exist dist\SR_Manager.exe (
    echo ✅ Build successful!
    echo    Executable: dist\SR_Manager.exe
    echo.
    echo    Copy firebase_client.py alongside the EXE and configure
    echo    FIREBASE_API_KEY and FIREBASE_PROJECT_ID before distributing.
) else (
    echo ❌ Build failed. Check errors above.
)
pause
