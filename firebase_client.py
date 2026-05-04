# firebase_client.py
"""
Firebase REST API client.
Handles Authentication and Firestore via HTTP requests.
No firebase-admin SDK required for the desktop app.
"""

import requests
import json
import time
import threading
from datetime import datetime, timezone
from typing import Optional

# ──────────────────────────────────────────────
# 🔧 CONFIGURE YOUR FIREBASE PROJECT HERE
# ──────────────────────────────────────────────
FIREBASE_API_KEY       = "YOUR_FIREBASE_API_KEY"          # Web API key from Firebase console
FIREBASE_PROJECT_ID    = "YOUR_FIREBASE_PROJECT_ID"       # e.g. "my-sr-app-12345"
# ──────────────────────────────────────────────

AUTH_BASE    = "https://identitytoolkit.googleapis.com/v1"
FIRESTORE_BASE = f"https://firestore.googleapis.com/v1/projects/{FIREBASE_PROJECT_ID}/databases/(default)/documents"


class FirebaseAuthError(Exception):
    """Raised when authentication fails."""
    pass


class FirebaseNetworkError(Exception):
    """Raised on network / connectivity issues."""
    pass


class FirebaseClient:
    """Thread-safe Firebase client using REST APIs."""

    def __init__(self):
        self._id_token: Optional[str]    = None
        self._refresh_token: Optional[str] = None
        self._token_expiry: float        = 0
        self._uid: Optional[str]         = None
        self._lock = threading.Lock()

    # ── Auth ─────────────────────────────────────────────────────────────────

    def login(self, email: str, password: str) -> dict:
        """Sign in with email/password. Returns user info dict."""
        url = f"{AUTH_BASE}/accounts:signInWithPassword?key={FIREBASE_API_KEY}"
        try:
            resp = requests.post(url, json={
                "email": email,
                "password": password,
                "returnSecureToken": True,
            }, timeout=10)
        except requests.exceptions.ConnectionError:
            raise FirebaseNetworkError("No internet connection. Please check your network.")
        except requests.exceptions.Timeout:
            raise FirebaseNetworkError("Request timed out. Please try again.")

        data = resp.json()
        if resp.status_code != 200:
            msg = data.get("error", {}).get("message", "LOGIN_FAILED")
            if msg == "EMAIL_NOT_FOUND":
                raise FirebaseAuthError("Email not registered.")
            elif msg == "INVALID_PASSWORD":
                raise FirebaseAuthError("Incorrect password.")
            elif msg == "USER_DISABLED":
                raise FirebaseAuthError("This account has been disabled.")
            else:
                raise FirebaseAuthError(f"Login failed: {msg}")

        with self._lock:
            self._id_token     = data["idToken"]
            self._refresh_token = data["refreshToken"]
            self._token_expiry = time.time() + int(data.get("expiresIn", 3600)) - 60
            self._uid          = data["localId"]

        return {
            "uid":   data["localId"],
            "email": data["email"],
            "name":  data.get("displayName", ""),
        }

    def logout(self):
        """Clear session tokens."""
        with self._lock:
            self._id_token     = None
            self._refresh_token = None
            self._token_expiry  = 0
            self._uid           = None

    def _refresh_token_if_needed(self):
        """Silently refresh id_token when it's about to expire."""
        with self._lock:
            if not self._refresh_token:
                return
            if time.time() < self._token_expiry:
                return
            refresh_token = self._refresh_token

        url = f"https://securetoken.googleapis.com/v1/token?key={FIREBASE_API_KEY}"
        try:
            resp = requests.post(url, json={
                "grant_type":    "refresh_token",
                "refresh_token": refresh_token,
            }, timeout=10)
            if resp.status_code == 200:
                d = resp.json()
                with self._lock:
                    self._id_token    = d["id_token"]
                    self._token_expiry = time.time() + int(d.get("expires_in", 3600)) - 60
        except Exception:
            pass  # Will fail gracefully on next request

    def _get_token(self) -> str:
        self._refresh_token_if_needed()
        with self._lock:
            if not self._id_token:
                raise FirebaseAuthError("Not authenticated. Please log in again.")
            return self._id_token

    def _headers(self) -> dict:
        return {"Authorization": f"Bearer {self._get_token()}"}

    def create_user(self, email: str, password: str, display_name: str = "") -> str:
        """Create a new Firebase Auth user. Returns UID."""
        url = f"{AUTH_BASE}/accounts:signUp?key={FIREBASE_API_KEY}"
        try:
            resp = requests.post(url, json={
                "email": email,
                "password": password,
                "displayName": display_name,
                "returnSecureToken": True,
            }, timeout=10)
        except requests.exceptions.ConnectionError:
            raise FirebaseNetworkError("No internet connection.")

        data = resp.json()
        if resp.status_code != 200:
            msg = data.get("error", {}).get("message", "UNKNOWN")
            if "EMAIL_EXISTS" in msg:
                raise FirebaseAuthError("This email is already registered.")
            raise FirebaseAuthError(f"User creation failed: {msg}")

        return data["localId"]

    @property
    def uid(self) -> Optional[str]:
        return self._uid

    # ── Firestore Helpers ─────────────────────────────────────────────────────

    def _to_firestore(self, data: dict) -> dict:
        """Convert Python dict to Firestore document fields format."""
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
            elif v is None:
                fields[k] = {"nullValue": None}
            elif isinstance(v, datetime):
                fields[k] = {"timestampValue": v.isoformat()}
            elif isinstance(v, dict):
                fields[k] = {"mapValue": {"fields": self._to_firestore(v)}}
            elif isinstance(v, list):
                values = []
                for item in v:
                    if isinstance(item, str):
                        values.append({"stringValue": item})
                    elif isinstance(item, dict):
                        values.append({"mapValue": {"fields": self._to_firestore(item)}})
                fields[k] = {"arrayValue": {"values": values}}
            else:
                fields[k] = {"stringValue": str(v)}
        return fields

    def _from_firestore(self, doc: dict) -> dict:
        """Convert Firestore document to Python dict."""
        result = {}
        fields = doc.get("fields", {})
        for k, v in fields.items():
            if "stringValue" in v:
                result[k] = v["stringValue"]
            elif "integerValue" in v:
                result[k] = int(v["integerValue"])
            elif "doubleValue" in v:
                result[k] = float(v["doubleValue"])
            elif "booleanValue" in v:
                result[k] = v["booleanValue"]
            elif "nullValue" in v:
                result[k] = None
            elif "timestampValue" in v:
                result[k] = v["timestampValue"]
            elif "mapValue" in v:
                result[k] = self._from_firestore(v["mapValue"])
            elif "arrayValue" in v:
                arr = v["arrayValue"].get("values", [])
                result[k] = [
                    item.get("stringValue",
                    self._from_firestore(item.get("mapValue", {}))) for item in arr
                ]
            else:
                result[k] = None
        # Extract document ID from 'name' field
        if "name" in doc:
            parts = doc["name"].split("/")
            result["id"] = parts[-1]
        return result

    def _request(self, method: str, url: str, **kwargs) -> requests.Response:
        """Make an authenticated HTTP request with error handling."""
        try:
            resp = requests.request(
                method, url,
                headers=self._headers(),
                timeout=15,
                **kwargs
            )
            return resp
        except requests.exceptions.ConnectionError:
            raise FirebaseNetworkError("No internet connection. Please check your network.")
        except requests.exceptions.Timeout:
            raise FirebaseNetworkError("Request timed out. Please try again.")

    # ── Firestore CRUD ────────────────────────────────────────────────────────

    def create_document(self, collection: str, data: dict, doc_id: Optional[str] = None) -> dict:
        """Create a Firestore document. Returns the created document dict."""
        if doc_id:
            url = f"{FIRESTORE_BASE}/{collection}/{doc_id}"
            method = "PATCH"
        else:
            url = f"{FIRESTORE_BASE}/{collection}"
            method = "POST"

        payload = {"fields": self._to_firestore(data)}
        resp = self._request(method, url, json=payload)

        if resp.status_code not in (200, 201):
            raise Exception(f"Firestore write failed: {resp.text}")
        return self._from_firestore(resp.json())

    def get_document(self, collection: str, doc_id: str) -> Optional[dict]:
        """Get a single document by ID."""
        url = f"{FIRESTORE_BASE}/{collection}/{doc_id}"
        resp = self._request("GET", url)
        if resp.status_code == 404:
            return None
        if resp.status_code != 200:
            raise Exception(f"Firestore read failed: {resp.text}")
        return self._from_firestore(resp.json())

    def update_document(self, collection: str, doc_id: str, data: dict):
        """Patch-update specific fields in a document."""
        url = f"{FIRESTORE_BASE}/{collection}/{doc_id}"
        field_paths = "&".join(f"updateMask.fieldPaths={k}" for k in data.keys())
        url = f"{url}?{field_paths}"
        payload = {"fields": self._to_firestore(data)}
        resp = self._request("PATCH", url, json=payload)
        if resp.status_code != 200:
            raise Exception(f"Firestore update failed: {resp.text}")

    def delete_document(self, collection: str, doc_id: str):
        """Delete a document."""
        url = f"{FIRESTORE_BASE}/{collection}/{doc_id}"
        resp = self._request("DELETE", url)
        if resp.status_code not in (200, 204):
            raise Exception(f"Firestore delete failed: {resp.text}")

    def get_collection(self, collection: str, page_size: int = 200) -> list[dict]:
        """Fetch all documents from a collection."""
        url = f"{FIRESTORE_BASE}/{collection}?pageSize={page_size}"
        resp = self._request("GET", url)
        if resp.status_code != 200:
            raise Exception(f"Firestore list failed: {resp.text}")
        data = resp.json()
        docs = []
        for doc in data.get("documents", []):
            docs.append(self._from_firestore(doc))
        return docs

    def query_collection(self, collection: str, filters: list[dict]) -> list[dict]:
        """
        Run a structured query on a collection.
        filters: list of {"field": str, "op": str, "value": any}
        Supported ops: EQUAL, NOT_EQUAL, LESS_THAN, GREATER_THAN, ARRAY_CONTAINS
        """
        url = f"{FIRESTORE_BASE}:runQuery"
        where_clauses = []
        for f in filters:
            value_key = "stringValue"
            val = f["value"]
            if isinstance(val, bool):
                value_key = "booleanValue"
            elif isinstance(val, int):
                value_key, val = "integerValue", str(val)
            elif isinstance(val, float):
                value_key = "doubleValue"

            where_clauses.append({
                "fieldFilter": {
                    "field": {"fieldPath": f["field"]},
                    "op": f["op"],
                    "value": {value_key: val},
                }
            })

        where = where_clauses[0] if len(where_clauses) == 1 else {
            "compositeFilter": {
                "op": "AND",
                "filters": where_clauses,
            }
        }

        payload = {
            "structuredQuery": {
                "from": [{"collectionId": collection}],
                "where": where,
                "orderBy": [{"field": {"fieldPath": "created_at"}, "direction": "DESCENDING"}],
            }
        }
        resp = self._request("POST", url, json=payload)
        if resp.status_code != 200:
            return []
        results = []
        for item in resp.json():
            if "document" in item:
                results.append(self._from_firestore(item["document"]))
        return results


# Singleton instance
firebase = FirebaseClient()
