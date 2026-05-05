from __future__ import annotations

from datetime import datetime
import threading
import time

from services.config_service import global_config
from services.whatsapp_service import send_daily_report


class DailyReportScheduler:
    def __init__(self):
        self._thread = None
        self._stop = threading.Event()
        self._last_run_date = None

    def start(self):
        if self._thread and self._thread.is_alive():
            return
        self._stop.clear()
        self._thread = threading.Thread(target=self._run_loop, daemon=True)
        self._thread.start()

    def stop(self):
        self._stop.set()

    def _run_loop(self):
        while not self._stop.is_set():
            now = datetime.now()
            cfg = global_config.get()
            report_time = cfg.get("report_time", "09:00")
            today = now.strftime("%Y-%m-%d")
            if now.strftime("%H:%M") == report_time and self._last_run_date != today:
                try:
                    send_daily_report()
                    self._last_run_date = today
                except Exception:
                    pass
            time.sleep(60)


daily_report_scheduler = DailyReportScheduler()
