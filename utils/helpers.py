# utils/helpers.py
"""
Shared helper functions for formatting, validation, and UI styling.
"""

import re
from datetime import datetime, timezone
from typing import Optional


# ── Formatting ─────────────────────────────────────────────────────────────

def format_datetime(ts: Optional[str]) -> str:
    """Convert ISO timestamp string to human-readable format."""
    if not ts:
        return "—"
    try:
        # Handle both 'Z' and '+00:00' suffixes
        clean = ts.replace("Z", "+00:00")
        dt = datetime.fromisoformat(clean)
        local = dt.astimezone()
        return local.strftime("%d %b %Y, %I:%M %p")
    except Exception:
        return ts[:19] if len(ts) >= 19 else ts


def format_date_only(ts: Optional[str]) -> str:
    """Return just the date portion."""
    if not ts:
        return "—"
    try:
        clean = ts.replace("Z", "+00:00")
        dt = datetime.fromisoformat(clean)
        return dt.strftime("%d %b %Y")
    except Exception:
        return ts[:10]


def utc_now_iso() -> str:
    """Return current UTC time as ISO string."""
    return datetime.now(timezone.utc).isoformat()


def status_color(status: str) -> str:
    """Return a hex color string for a given SR status."""
    mapping = {
        "open":        "#3B82F6",   # blue
        "in_progress": "#F59E0B",   # amber
        "completed":   "#10B981",   # green
        "closed":      "#6B7280",   # gray
    }
    return mapping.get(status.lower(), "#6B7280")


def role_badge_color(role: str) -> str:
    """Return a hex color for user role badges."""
    mapping = {
        "admin":     "#EF4444",
        "manager":   "#8B5CF6",
        "technical": "#06B6D4",
    }
    return mapping.get(role.lower(), "#6B7280")


def truncate(text: str, max_len: int = 60) -> str:
    """Truncate a string with ellipsis."""
    if not text:
        return ""
    return text if len(text) <= max_len else text[:max_len - 3] + "..."


# ── Validation ──────────────────────────────────────────────────────────────

def validate_email(email: str) -> bool:
    pattern = r"^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$"
    return bool(re.match(pattern, email.strip()))


def validate_password(password: str) -> tuple[bool, str]:
    """Returns (is_valid, error_message)."""
    if len(password) < 6:
        return False, "Password must be at least 6 characters."
    return True, ""


def validate_required(value: str, field_name: str = "Field") -> tuple[bool, str]:
    if not value or not value.strip():
        return False, f"{field_name} is required."
    return True, ""


# ── App-wide stylesheet ──────────────────────────────────────────────────────

APP_STYLE = """
QMainWindow, QDialog {
    background-color: #F1F5F9;
}

QWidget {
    font-family: 'Segoe UI', Arial, sans-serif;
    font-size: 13px;
    color: #1E293B;
}

/* Sidebar */
#sidebar {
    background-color: #1E293B;
    min-width: 220px;
    max-width: 220px;
}

#sidebar QLabel {
    color: #CBD5E1;
}

#sidebar QPushButton {
    background-color: transparent;
    color: #CBD5E1;
    border: none;
    text-align: left;
    padding: 10px 20px;
    font-size: 13px;
    border-radius: 6px;
    margin: 2px 8px;
}

#sidebar QPushButton:hover {
    background-color: #334155;
    color: #F1F5F9;
}

#sidebar QPushButton:checked {
    background-color: #3B82F6;
    color: white;
    font-weight: bold;
}

/* Cards */
.card {
    background-color: white;
    border-radius: 10px;
    padding: 16px;
}

/* Primary button */
QPushButton#btn_primary {
    background-color: #3B82F6;
    color: white;
    border: none;
    border-radius: 6px;
    padding: 8px 20px;
    font-weight: bold;
}

QPushButton#btn_primary:hover {
    background-color: #2563EB;
}

QPushButton#btn_primary:pressed {
    background-color: #1D4ED8;
}

/* Danger button */
QPushButton#btn_danger {
    background-color: #EF4444;
    color: white;
    border: none;
    border-radius: 6px;
    padding: 8px 20px;
    font-weight: bold;
}

QPushButton#btn_danger:hover {
    background-color: #DC2626;
}

/* Success button */
QPushButton#btn_success {
    background-color: #10B981;
    color: white;
    border: none;
    border-radius: 6px;
    padding: 8px 20px;
    font-weight: bold;
}

QPushButton#btn_success:hover {
    background-color: #059669;
}

/* Secondary button */
QPushButton#btn_secondary {
    background-color: #E2E8F0;
    color: #475569;
    border: none;
    border-radius: 6px;
    padding: 8px 20px;
    font-weight: bold;
}

QPushButton#btn_secondary:hover {
    background-color: #CBD5E1;
}

/* Inputs */
QLineEdit, QTextEdit, QComboBox {
    background-color: white;
    border: 1.5px solid #CBD5E1;
    border-radius: 6px;
    padding: 7px 10px;
    color: #1E293B;
}

QLineEdit:focus, QTextEdit:focus, QComboBox:focus {
    border-color: #3B82F6;
    outline: none;
}

QComboBox::drop-down {
    border: none;
    padding-right: 8px;
}

/* Table */
QTableWidget {
    background-color: white;
    border: 1px solid #E2E8F0;
    border-radius: 8px;
    gridline-color: #F1F5F9;
    selection-background-color: #EFF6FF;
    selection-color: #1E293B;
}

QTableWidget::item {
    padding: 8px 12px;
    border-bottom: 1px solid #F1F5F9;
}

QHeaderView::section {
    background-color: #F8FAFC;
    color: #64748B;
    font-weight: bold;
    font-size: 12px;
    padding: 10px 12px;
    border: none;
    border-bottom: 2px solid #E2E8F0;
}

/* Scrollbar */
QScrollBar:vertical {
    background: #F1F5F9;
    width: 8px;
    border-radius: 4px;
}

QScrollBar::handle:vertical {
    background: #CBD5E1;
    border-radius: 4px;
    min-height: 30px;
}

QScrollBar::handle:vertical:hover {
    background: #94A3B8;
}

QScrollBar::add-line:vertical, QScrollBar::sub-line:vertical {
    height: 0;
}

/* Status indicator badges (used in labels) */
QLabel#badge_open {
    color: #1D4ED8;
    background-color: #DBEAFE;
    border-radius: 4px;
    padding: 2px 8px;
    font-size: 11px;
    font-weight: bold;
}

QLabel#badge_in_progress {
    color: #92400E;
    background-color: #FEF3C7;
    border-radius: 4px;
    padding: 2px 8px;
    font-size: 11px;
    font-weight: bold;
}

QLabel#badge_completed {
    color: #065F46;
    background-color: #D1FAE5;
    border-radius: 4px;
    padding: 2px 8px;
    font-size: 11px;
    font-weight: bold;
}

QLabel#badge_closed {
    color: #374151;
    background-color: #F3F4F6;
    border-radius: 4px;
    padding: 2px 8px;
    font-size: 11px;
    font-weight: bold;
}

/* Error label */
QLabel#error_label {
    color: #EF4444;
    font-size: 12px;
}

/* Info label */
QLabel#info_label {
    color: #6B7280;
    font-size: 12px;
}

/* Section title */
QLabel#section_title {
    font-size: 18px;
    font-weight: bold;
    color: #0F172A;
}

/* Stats card */
QFrame#stat_card {
    background-color: white;
    border-radius: 10px;
    border: 1px solid #E2E8F0;
}

/* Login panel */
QFrame#login_card {
    background-color: white;
    border-radius: 14px;
    border: 1px solid #E2E8F0;
}

/* Separator */
QFrame[frameShape="4"] {
    color: #E2E8F0;
}

/* Group Box */
QGroupBox {
    border: 1.5px solid #E2E8F0;
    border-radius: 8px;
    margin-top: 12px;
    padding-top: 8px;
    font-weight: bold;
    color: #475569;
}

QGroupBox::title {
    subcontrol-origin: margin;
    left: 12px;
    padding: 0 6px;
}
"""
