# ui/login.py
"""
Login screen with email/password authentication.
Emits login_success(uid, email, name, role) signal on success.
"""

from PyQt6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel,
    QLineEdit, QPushButton, QFrame, QSizePolicy
)
from PyQt6.QtCore import Qt, pyqtSignal, QThread, pyqtSlot
from PyQt6.QtGui import QFont, QPixmap, QColor, QPalette

from firebase_client import firebase, FirebaseAuthError, FirebaseNetworkError
from utils.helpers import validate_email


class LoginWorker(QThread):
    """Background thread for Firebase login."""
    success = pyqtSignal(dict, dict)   # (auth_result, user_doc)
    error   = pyqtSignal(str)

    def __init__(self, email: str, password: str):
        super().__init__()
        self.email    = email
        self.password = password

    def run(self):
        try:
            auth = firebase.login(self.email, self.password)
            # Load user profile from Firestore
            user_doc = firebase.get_document("users", auth["uid"])
            if not user_doc:
                self.error.emit("Your account exists in Auth but not in the database.\n"
                                "Please contact your administrator.")
                return
            self.success.emit(auth, user_doc)
        except (FirebaseAuthError, FirebaseNetworkError) as e:
            self.error.emit(str(e))
        except Exception as e:
            self.error.emit(f"Unexpected error: {e}")


class LoginScreen(QWidget):
    """Full-page login screen."""
    login_success = pyqtSignal(str, str, str, str)  # uid, email, name, role

    def __init__(self):
        super().__init__()
        self._worker = None
        self._build_ui()

    def _build_ui(self):
        # Outer layout - centered
        outer = QVBoxLayout(self)
        outer.setAlignment(Qt.AlignmentFlag.AlignCenter)
        outer.setContentsMargins(0, 0, 0, 0)

        # Background frame
        bg = QFrame()
        bg.setStyleSheet("background-color: #F1F5F9;")
        bg_layout = QVBoxLayout(bg)
        bg_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)

        # Login card
        card = QFrame()
        card.setObjectName("login_card")
        card.setFixedWidth(420)
        card.setStyleSheet("""
            QFrame#login_card {
                background-color: white;
                border-radius: 14px;
                border: 1px solid #E2E8F0;
            }
        """)

        card_layout = QVBoxLayout(card)
        card_layout.setSpacing(16)
        card_layout.setContentsMargins(40, 40, 40, 40)

        # Logo / brand area
        brand_layout = QVBoxLayout()
        brand_layout.setAlignment(Qt.AlignmentFlag.AlignCenter)
        brand_layout.setSpacing(4)

        icon_label = QLabel("🛠")
        icon_label.setStyleSheet("font-size: 40px;")
        icon_label.setAlignment(Qt.AlignmentFlag.AlignCenter)

        title = QLabel("SR Manager")
        title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        title.setStyleSheet("font-size: 24px; font-weight: bold; color: #0F172A;")

        subtitle = QLabel("Service Request Management System")
        subtitle.setAlignment(Qt.AlignmentFlag.AlignCenter)
        subtitle.setStyleSheet("font-size: 12px; color: #64748B;")

        brand_layout.addWidget(icon_label)
        brand_layout.addWidget(title)
        brand_layout.addWidget(subtitle)
        card_layout.addLayout(brand_layout)

        # Divider
        div = QFrame()
        div.setFrameShape(QFrame.Shape.HLine)
        div.setStyleSheet("color: #E2E8F0;")
        card_layout.addWidget(div)

        # Email field
        email_label = QLabel("Email Address")
        email_label.setStyleSheet("font-size: 12px; font-weight: 600; color: #374151;")
        card_layout.addWidget(email_label)

        self.email_input = QLineEdit()
        self.email_input.setPlaceholderText("you@company.com")
        self.email_input.setFixedHeight(40)
        self.email_input.setStyleSheet("""
            QLineEdit {
                border: 1.5px solid #CBD5E1;
                border-radius: 6px;
                padding: 0 12px;
                font-size: 13px;
                color: #1E293B;
            }
            QLineEdit:focus { border-color: #3B82F6; }
        """)
        card_layout.addWidget(self.email_input)

        # Password field
        pwd_label = QLabel("Password")
        pwd_label.setStyleSheet("font-size: 12px; font-weight: 600; color: #374151;")
        card_layout.addWidget(pwd_label)

        self.pwd_input = QLineEdit()
        self.pwd_input.setEchoMode(QLineEdit.EchoMode.Password)
        self.pwd_input.setPlaceholderText("••••••••")
        self.pwd_input.setFixedHeight(40)
        self.pwd_input.setStyleSheet("""
            QLineEdit {
                border: 1.5px solid #CBD5E1;
                border-radius: 6px;
                padding: 0 12px;
                font-size: 13px;
                color: #1E293B;
            }
            QLineEdit:focus { border-color: #3B82F6; }
        """)
        card_layout.addWidget(self.pwd_input)

        # Error label
        self.error_lbl = QLabel("")
        self.error_lbl.setObjectName("error_label")
        self.error_lbl.setStyleSheet("color: #EF4444; font-size: 12px;")
        self.error_lbl.setWordWrap(True)
        self.error_lbl.setVisible(False)
        card_layout.addWidget(self.error_lbl)

        # Login button
        self.login_btn = QPushButton("Sign In")
        self.login_btn.setObjectName("btn_primary")
        self.login_btn.setFixedHeight(42)
        self.login_btn.setStyleSheet("""
            QPushButton {
                background-color: #3B82F6;
                color: white;
                border: none;
                border-radius: 6px;
                font-size: 14px;
                font-weight: bold;
            }
            QPushButton:hover { background-color: #2563EB; }
            QPushButton:pressed { background-color: #1D4ED8; }
            QPushButton:disabled { background-color: #93C5FD; }
        """)
        self.login_btn.clicked.connect(self._do_login)
        card_layout.addWidget(self.login_btn)

        # Enter key support
        self.pwd_input.returnPressed.connect(self._do_login)
        self.email_input.returnPressed.connect(lambda: self.pwd_input.setFocus())

        # Footer
        footer = QLabel("© 2024 SR Manager  •  All roles require admin setup")
        footer.setAlignment(Qt.AlignmentFlag.AlignCenter)
        footer.setStyleSheet("font-size: 10px; color: #94A3B8;")
        card_layout.addWidget(footer)

        bg_layout.addWidget(card)
        outer.addWidget(bg)

    def _do_login(self):
        email    = self.email_input.text().strip()
        password = self.pwd_input.text()

        # Client-side validation
        if not email or not password:
            self._show_error("Please enter your email and password.")
            return
        if not validate_email(email):
            self._show_error("Please enter a valid email address.")
            return

        self._set_loading(True)
        self._worker = LoginWorker(email, password)
        self._worker.success.connect(self._on_login_success)
        self._worker.error.connect(self._on_login_error)
        self._worker.start()

    @pyqtSlot(dict, dict)
    def _on_login_success(self, auth: dict, user_doc: dict):
        self._set_loading(False)
        uid   = auth["uid"]
        email = auth["email"]
        name  = user_doc.get("name", email.split("@")[0])
        role  = user_doc.get("role", "technical")
        self.login_success.emit(uid, email, name, role)

    @pyqtSlot(str)
    def _on_login_error(self, msg: str):
        self._set_loading(False)
        self._show_error(msg)

    def _show_error(self, msg: str):
        self.error_lbl.setText(f"⚠ {msg}")
        self.error_lbl.setVisible(True)

    def _set_loading(self, loading: bool):
        self.error_lbl.setVisible(False)
        self.login_btn.setEnabled(not loading)
        self.email_input.setEnabled(not loading)
        self.pwd_input.setEnabled(not loading)
        self.login_btn.setText("Signing in…" if loading else "Sign In")
