from __future__ import annotations

import threading
from typing import Dict

from firebase_client import firebase

DEFAULT_CONFIG = {
    "company_name": "SR Manager",
    "whatsapp_template": "{company_name} Daily SR Report\n{report}",
    "email_template": "{company_name}\n\n{body}",
    "whatsapp_number": "",
    "report_time": "09:00",
}


class GlobalConfigService:
    def __init__(self):
        self._lock = threading.Lock()
        self._config = DEFAULT_CONFIG.copy()

    def load(self) -> Dict[str, str]:
        try:
            doc = firebase.get_document("settings", "global_config")
            merged = DEFAULT_CONFIG.copy()
            merged.update({k: str(v) for k, v in doc.items() if k in DEFAULT_CONFIG})
            with self._lock:
                self._config = merged
        except Exception:
            pass
        return self.get()

    def get(self) -> Dict[str, str]:
        with self._lock:
            return dict(self._config)

    def save(self, data: Dict[str, str]):
        merged = DEFAULT_CONFIG.copy()
        merged.update({k: str(v) for k, v in data.items() if k in DEFAULT_CONFIG})
        try:
            firebase.update_document("settings", "global_config", merged)
        except Exception:
            firebase.create_document("settings", merged, doc_id="global_config")
        with self._lock:
            self._config = merged


global_config = GlobalConfigService()
