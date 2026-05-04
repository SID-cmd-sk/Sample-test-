@echo off
echo ============================================
echo  SR Manager — Service Request System
echo ============================================
echo.
echo Starting application...
python main.py
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo ERROR: Application failed to start.
    echo Please ensure Python is installed and requirements are met.
    echo Run: pip install -r requirements.txt
    pause
)
