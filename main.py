# main.py
"""
SR Manager Desktop Application
Entry point: initializes PyQt6 app, shows login, routes by role.
"""

import sys
from PyQt6.QtWidgets import QApplication, QMainWindow, QStackedWidget, QMessageBox
from PyQt6.QtCore import Qt, pyqtSlot
from PyQt6.QtGui import QIcon

from utils.auth import session
from utils.helpers import APP_STYLE
from ui.login import LoginScreen
from ui.admin_dashboard import AdminDashboard
from ui.manager_dashboard import ManagerDashboard
from ui.technical_dashboard import TechnicalDashboard
from services.config_service import global_config
from services.scheduler import daily_report_scheduler


class MainWindow(QMainWindow):
    """Root window — hosts a stacked widget with Login + Dashboards."""

    def __init__(self):
        super().__init__()
        self.setWindowTitle("SR Manager — Service Request System")
        self.setMinimumSize(1100, 700)
        self.resize(1280, 800)

        # Center the window
        screen = QApplication.primaryScreen()
        if screen:
            geo = screen.availableGeometry()
            self.move(
                (geo.width()  - self.width())  // 2,
                (geo.height() - self.height()) // 2,
            )

        self._stack = QStackedWidget()
        self.setCentralWidget(self._stack)

        # Pages
        self._login       = LoginScreen()
        self._admin_dash  = None   # lazy
        self._mgr_dash    = None
        self._tech_dash   = None

        self._stack.addWidget(self._login)
        self._login.login_success.connect(self._on_login_success)

    @pyqtSlot(str, str, str, str)
    def _on_login_success(self, uid: str, email: str, name: str, role: str):
        """Called after successful Firebase authentication."""
        session.set(uid, email, name, role)

        if role == "admin":
            self._show_admin()
        elif role == "manager":
            self._show_manager()
        elif role == "technical":
            self._show_technical()
        else:
            QMessageBox.warning(
                self, "Unknown Role",
                f"Role '{role}' is not recognized.\nPlease contact your administrator."
            )

    # ── Admin ─────────────────────────────────────────────────────────────────

    def _show_admin(self):
        if self._admin_dash is None:
            self._admin_dash = AdminDashboard()
            self._admin_dash.logout_requested.connect(self._on_logout)
            self._stack.addWidget(self._admin_dash)

        self._stack.setCurrentWidget(self._admin_dash)
        self.setWindowTitle(f"SR Manager — Admin Portal ({session.name})")
        self._admin_dash.start_polling()

    # ── Manager ───────────────────────────────────────────────────────────────

    def _show_manager(self):
        if self._mgr_dash is None:
            self._mgr_dash = ManagerDashboard()
            self._mgr_dash.logout_requested.connect(self._on_logout)
            self._stack.addWidget(self._mgr_dash)

        self._stack.setCurrentWidget(self._mgr_dash)
        self.setWindowTitle(f"SR Manager — Manager Portal ({session.name})")
        self._mgr_dash.start_polling()

    # ── Technical ─────────────────────────────────────────────────────────────

    def _show_technical(self):
        if self._tech_dash is None:
            self._tech_dash = TechnicalDashboard()
            self._tech_dash.logout_requested.connect(self._on_logout)
            self._stack.addWidget(self._tech_dash)

        self._stack.setCurrentWidget(self._tech_dash)
        self.setWindowTitle(f"SR Manager — Field Portal ({session.name})")
        self._tech_dash.start_polling()

    # ── Logout ────────────────────────────────────────────────────────────────

    def _on_logout(self):
        """Stop all dashboards, clear session, return to login screen."""
        if self._admin_dash:
            self._admin_dash.stop_polling()
        if self._mgr_dash:
            self._mgr_dash.stop_polling()
        if self._tech_dash:
            self._tech_dash.stop_polling()

        session.clear()

        # Destroy dashboards so they rebuild fresh on next login
        # (prevents stale state after role changes)
        if self._admin_dash:
            self._stack.removeWidget(self._admin_dash)
            self._admin_dash.deleteLater()
            self._admin_dash = None
        if self._mgr_dash:
            self._stack.removeWidget(self._mgr_dash)
            self._mgr_dash.deleteLater()
            self._mgr_dash = None
        if self._tech_dash:
            self._stack.removeWidget(self._tech_dash)
            self._tech_dash.deleteLater()
            self._tech_dash = None

        # Clear login fields
        self._login.email_input.clear()
        self._login.pwd_input.clear()
        self._login.error_lbl.setVisible(False)

        self._stack.setCurrentWidget(self._login)
        self.setWindowTitle("SR Manager — Service Request System")


def main():
    global_config.load()
    app = QApplication(sys.argv)
    app.setApplicationName("SR Manager")
    app.setOrganizationName("SR Manager")
    app.setStyleSheet(APP_STYLE)

    # Enable HiDPI on Qt versions that still expose this attribute
    if hasattr(Qt.ApplicationAttribute, "AA_UseHighDpiPixmaps"):
        app.setAttribute(Qt.ApplicationAttribute.AA_UseHighDpiPixmaps, True)

    window = MainWindow()
    window.show()
    daily_report_scheduler.start()
    exit_code = app.exec()
    daily_report_scheduler.stop()
    sys.exit(exit_code)


if __name__ == "__main__":
    main()
