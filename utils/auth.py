# utils/auth.py
"""
Session management and role-based access control helpers.
"""

from typing import Optional


class Session:
    """Holds the currently logged-in user's info."""

    _instance: Optional["Session"] = None

    def __init__(self):
        self.uid:   Optional[str] = None
        self.email: Optional[str] = None
        self.name:  Optional[str] = None
        self.role:  Optional[str] = None  # "admin" | "manager" | "technical"

    @classmethod
    def get(cls) -> "Session":
        if cls._instance is None:
            cls._instance = Session()
        return cls._instance

    def set(self, uid: str, email: str, name: str, role: str):
        self.uid   = uid
        self.email = email
        self.name  = name
        self.role  = role

    def clear(self):
        self.uid   = None
        self.email = None
        self.name  = None
        self.role  = None

    def is_logged_in(self) -> bool:
        return self.uid is not None

    def is_admin(self) -> bool:
        return self.role == "admin"

    def is_manager(self) -> bool:
        return self.role == "manager"

    def is_technical(self) -> bool:
        return self.role == "technical"

    def can_create_user(self) -> bool:
        return self.is_admin()

    def can_assign_sr(self) -> bool:
        return self.role in ("admin", "manager")

    def can_close_sr(self) -> bool:
        return self.role in ("admin", "manager")

    def can_view_all_srs(self) -> bool:
        return self.role in ("admin", "manager")


# Global singleton
session = Session.get()
