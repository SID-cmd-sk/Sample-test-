# firebase_client.py

import requests
import time
import threading
from datetime import datetime, timezone
from typing import Optional, List, Dict

# ──────────────────────────────────────────────
# 🔧 CONFIG
# ──────────────────────────────────────────────
FIREBASE_API_KEY = "AIzaSyA0zVKt6GgirSbH_gAWIoAffyu47VXEuDI"
FIREBASE_PROJECT_ID = "srlog-7e429"

AUTH_BASE = "https://identitytoolkit.googleapis.com/v1"
FIRESTORE_BASE = f"https://firestore.googleapis.com/v1/projects/{FIREBASE_PROJECT_ID}/databases/(default)/documents"


# ──────────────────────────────────────────────
# ❗ CUSTOM ERRORS
# ──────────────────────────────────────────────
class FirebaseAuthError(Exception):
    pass


class FirebaseNetworkError(Exception):
    pass


# ──────────────────────────────────────────────
# 🚀 CLIENT
# ──────────────────────────────────────────────
class FirebaseClient:
    def __init__(self):
        self._id_token: Optional[str] = None
        self._refresh_token: Optional[str] = None
        self._token_expiry: float = 0
        self._uid: Optional[str] = None
        self._lock = threading.Lock()

    # ───────────────── AUTH ─────────────────

    def login(self, email: str, password: str) -> Dict:
        url = f"{AUTH_BASE}/accounts:signInWithPassword?key={FIREBASE_API_KEY}"

        try:
            res = requests.post(url, json={
                "email": email,
                "password": password,
                "returnSecureToken": True
            }, timeout=10)
        except requests.exceptions.ConnectionError:
            raise FirebaseNetworkError("No internet connection")

        data = res.json()

        if res.status_code != 200:
            msg = data.get("error", {}).get("message", "")
            if msg == "EMAIL_NOT_FOUND":
                raise FirebaseAuthError("Email not found")
            elif msg == "INVALID_PASSWORD":
                raise FirebaseAuthError("Wrong password")
            else:
                raise FirebaseAuthError(msg)

        with self._lock:
            self._id_token = data["idToken"]
            self._refresh_token = data["refreshToken"]
            self._token_expiry = time.time() + int(data["expiresIn"]) - 60
            self._uid = data["localId"]

        return {"uid": self._uid, "email": data["email"]}

    def _refresh_token_if_needed(self):
        with self._lock:
            if not self._refresh_token or time.time() < self._token_expiry:
                return
            refresh_token = self._refresh_token

        url = f"https://securetoken.googleapis.com/v1/token?key={FIREBASE_API_KEY}"

        res = requests.post(url, json={
            "grant_type": "refresh_token",
            "refresh_token": refresh_token
        })

        if res.status_code == 200:
            d = res.json()
            with self._lock:
                self._id_token = d["id_token"]
                self._token_expiry = time.time() + int(d["expires_in"]) - 60

    def _get_headers(self):
        self._refresh_token_if_needed()

        if not self._id_token:
            raise FirebaseAuthError("Not logged in")

        return {"Authorization": f"Bearer {self._id_token}"}

    @property
    def uid(self):
        return self._uid

    # ───────────────── FIRESTORE FORMAT ─────────────────

    def _to_firestore(self, data: dict):
        fields = {}
        for k, v in data.items():
            if isinstance(v, str):
                fields[k] = {"stringValue": v}
            elif isinstance(v, bool):
                fields[k] = {"booleanValue": v}
            elif isinstance(v, int):
                fields[k] = {"integerValue": str(v)}
            elif isinstance(v, float):
                fields[k] = {"doubleValue": v}
            elif isinstance(v, datetime):
                fields[k] = {"timestampValue": v.isoformat()}
            else:
                fields[k] = {"stringValue": str(v)}
        return fields

    def _from_firestore(self, doc):
        result = {}
        for k, v in doc.get("fields", {}).items():
            if "stringValue" in v:
                result[k] = v["stringValue"]
            elif "timestampValue" in v:
                result[k] = v["timestampValue"]
            elif "integerValue" in v:
                result[k] = int(v["integerValue"])
        result["id"] = doc["name"].split("/")[-1]
        return result

    # ───────────────── CRUD ─────────────────

    def get_document(self, collection: str, doc_id: str):
        url = f"{FIRESTORE_BASE}/{collection}/{doc_id}"
        res = requests.get(url, headers=self._get_headers())

        if res.status_code != 200:
            raise Exception("Fetch failed")

        return self._from_firestore(res.json())

    def get_collection(self, collection: str) -> List[dict]:
        url = f"{FIRESTORE_BASE}/{collection}"
        res = requests.get(url, headers=self._get_headers())

        if res.status_code != 200:
            return []

        docs = res.json().get("documents", [])
        return [self._from_firestore(d) for d in docs]

    def create_document(self, collection: str, data: dict, doc_id: str | None = None):
        url = f"{FIRESTORE_BASE}/{collection}"
        payload = {"fields": self._to_firestore(data)}

        if doc_id:
            url = f"{url}?documentId={doc_id}"
        res = requests.post(url, headers=self._get_headers(), json=payload)

        if res.status_code not in (200, 201):
            raise Exception("Create failed")

        return self._from_firestore(res.json())

    def update_document(self, collection: str, doc_id: str, data: dict):
        field_mask = "&".join([f"updateMask.fieldPaths={k}" for k in data])
        url = f"{FIRESTORE_BASE}/{collection}/{doc_id}?{field_mask}"

        payload = {"fields": self._to_firestore(data)}
        res = requests.patch(url, headers=self._get_headers(), json=payload)

        if res.status_code != 200:
            raise Exception("Update failed")

    # ───────────────── SR HELPERS ─────────────────

    def get_my_tasks(self):
        """Fetch SRs assigned to current user"""
        url = f"{FIRESTORE_BASE}:runQuery"

        payload = {
            "structuredQuery": {
                "from": [{"collectionId": "service_requests"}],
                "where": {
                    "fieldFilter": {
                        "field": {"fieldPath": "assigned_to"},
                        "op": "EQUAL",
                        "value": {"stringValue": self._uid}
                    }
                }
            }
        }

        res = requests.post(url, headers=self._get_headers(), json=payload)

        results = []
        for item in res.json():
            if "document" in item:
                results.append(self._from_firestore(item["document"]))

        return results

    def update_status(self, sr_id: str, status: str):
        self.update_document("service_requests", sr_id, {
            "status": status,
            "updated_at": datetime.now(timezone.utc)
        })


# Singleton
firebase = FirebaseClient()