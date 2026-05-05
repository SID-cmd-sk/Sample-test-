# ui/admin_dashboard.py
"""
Admin Dashboard:
- View all users
- Create new users (Firebase Auth + Firestore)
- Assign roles
- View all SRs
"""

from PyQt6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QTableWidget, QTableWidgetItem, QHeaderView, QFrame,
    QLineEdit, QComboBox, QDialog, QFormLayout, QMessageBox,
    QTextEdit, QSizePolicy, QScrollArea, QSplitter
)
from PyQt6.QtCore import Qt, pyqtSignal, QThread, pyqtSlot, QTimer
from PyQt6.QtGui import QColor, QFont

from firebase_client import firebase, FirebaseAuthError, FirebaseNetworkError
from utils.auth import session
from utils.helpers import format_datetime, role_badge_color, status_color, utc_now_iso, validate_email, validate_password
from ui.admin_settings import AdminSettingsPanel


# ── Background Workers ────────────────────────────────────────────────────────

class LoadUsersWorker(QThread):
    done  = pyqtSignal(list)
    error = pyqtSignal(str)

    def run(self):
        try:
            users = firebase.get_collection("users")
            self.done.emit(users)
        except Exception as e:
            self.error.emit(str(e))


class LoadSRsWorker(QThread):
    done  = pyqtSignal(list)
    error = pyqtSignal(str)

    def run(self):
        try:
            srs = firebase.get_collection("service_requests")
            self.done.emit(srs)
        except Exception as e:
            self.error.emit(str(e))


class CreateUserWorker(QThread):
    done  = pyqtSignal()
    error = pyqtSignal(str)

    def __init__(self, email, password, name, role):
        super().__init__()
        self.email, self.password, self.name, self.role = email, password, name, role

    def run(self):
        try:
            uid = firebase.create_user(self.email, self.password, self.name)
            firebase.create_document("users", {
                "uid":        uid,
                "email":      self.email,
                "name":       self.name,
                "role":       self.role,
                "created_at": utc_now_iso(),
            }, doc_id=uid)
            self.done.emit()
        except (FirebaseAuthError, FirebaseNetworkError) as e:
            self.error.emit(str(e))
        except Exception as e:
            self.error.emit(f"Failed to create user: {e}")


class UpdateRoleWorker(QThread):
    done  = pyqtSignal()
    error = pyqtSignal(str)

    def __init__(self, uid, new_role):
        super().__init__()
        self.uid, self.new_role = uid, new_role

    def run(self):
        try:
            firebase.update_document("users", self.uid, {
                "role":       self.new_role,
                "updated_at": utc_now_iso(),
            })
            self.done.emit()
        except Exception as e:
            self.error.emit(str(e))


# ── Create User Dialog ────────────────────────────────────────────────────────

class CreateUserDialog(QDialog):
    user_created = pyqtSignal()

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("Create New User")
        self.setFixedSize(420, 360)
        self._worker = None
        self._build_ui()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(24, 24, 24, 24)

        title = QLabel("👤  Create New User")
        title.setStyleSheet("font-size: 16px; font-weight: bold; color: #0F172A;")
        layout.addWidget(title)

        form = QFormLayout()
        form.setSpacing(10)

        self.name_input = QLineEdit()
        self.name_input.setPlaceholderText("Full name")
        self.name_input.setFixedHeight(36)

        self.email_input = QLineEdit()
        self.email_input.setPlaceholderText("email@company.com")
        self.email_input.setFixedHeight(36)

        self.pwd_input = QLineEdit()
        self.pwd_input.setEchoMode(QLineEdit.EchoMode.Password)
        self.pwd_input.setPlaceholderText("Min. 6 characters")
        self.pwd_input.setFixedHeight(36)

        self.role_combo = QComboBox()
        self.role_combo.addItems(["technical", "manager", "admin"])
        self.role_combo.setFixedHeight(36)

        form.addRow("Full Name *", self.name_input)
        form.addRow("Email *",     self.email_input)
        form.addRow("Password *",  self.pwd_input)
        form.addRow("Role *",      self.role_combo)
        layout.addLayout(form)

        self.error_lbl = QLabel("")
        self.error_lbl.setStyleSheet("color: #EF4444; font-size: 12px;")
        self.error_lbl.setWordWrap(True)
        self.error_lbl.setVisible(False)
        layout.addWidget(self.error_lbl)

        # Buttons
        btn_row = QHBoxLayout()
        cancel_btn = QPushButton("Cancel")
        cancel_btn.setObjectName("btn_secondary")
        cancel_btn.clicked.connect(self.reject)

        self.create_btn = QPushButton("Create User")
        self.create_btn.setObjectName("btn_primary")
        self.create_btn.clicked.connect(self._submit)

        btn_row.addWidget(cancel_btn)
        btn_row.addWidget(self.create_btn)
        layout.addLayout(btn_row)

    def _submit(self):
        name  = self.name_input.text().strip()
        email = self.email_input.text().strip()
        pwd   = self.pwd_input.text()
        role  = self.role_combo.currentText()

        if not name:
            return self._show_error("Full name is required.")
        if not validate_email(email):
            return self._show_error("Enter a valid email address.")
        ok, msg = validate_password(pwd)
        if not ok:
            return self._show_error(msg)

        self.create_btn.setEnabled(False)
        self.create_btn.setText("Creating…")
        self._worker = CreateUserWorker(email, pwd, name, role)
        self._worker.done.connect(self._on_done)
        self._worker.error.connect(self._on_error)
        self._worker.start()

    def _on_done(self):
        self.user_created.emit()
        self.accept()

    def _on_error(self, msg):
        self.create_btn.setEnabled(True)
        self.create_btn.setText("Create User")
        self._show_error(msg)

    def _show_error(self, msg):
        self.error_lbl.setText(f"⚠ {msg}")
        self.error_lbl.setVisible(True)


# ── Admin Dashboard ───────────────────────────────────────────────────────────

class AdminDashboard(QWidget):
    logout_requested = pyqtSignal()

    def __init__(self):
        super().__init__()
        self._users: list[dict] = []
        self._srs:   list[dict] = []
        self._poll_timer = QTimer()
        self._poll_timer.setInterval(3000)
        self._poll_timer.timeout.connect(self._refresh_all)
        self._workers = []
        self._build_ui()

    def start_polling(self):
        self._refresh_all()
        self._poll_timer.start()

    def stop_polling(self):
        self._poll_timer.stop()

    def _build_ui(self):
        root = QHBoxLayout(self)
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(0)

        # ── Sidebar ──────────────────────────────────────────────────────────
        sidebar = QFrame()
        sidebar.setObjectName("sidebar")
        sidebar.setFixedWidth(220)
        sidebar_layout = QVBoxLayout(sidebar)
        sidebar_layout.setContentsMargins(0, 20, 0, 20)
        sidebar_layout.setSpacing(4)

        brand = QLabel("🛠  SR Manager")
        brand.setStyleSheet("color: white; font-size: 16px; font-weight: bold; padding: 0 20px; margin-bottom: 8px;")
        sidebar_layout.addWidget(brand)

        role_lbl = QLabel(f"Admin  •  {session.name}")
        role_lbl.setStyleSheet("color: #94A3B8; font-size: 11px; padding: 0 20px; margin-bottom: 16px;")
        sidebar_layout.addWidget(role_lbl)

        # Nav buttons
        self.nav_users_btn = QPushButton("👥  Users")
        self.nav_users_btn.setCheckable(True)
        self.nav_users_btn.setChecked(True)
        self.nav_users_btn.clicked.connect(lambda: self._switch_tab(0))

        self.nav_sr_btn = QPushButton("📋  All Service Requests")

        self.nav_settings_btn = QPushButton("⚙️  Settings")
        self.nav_settings_btn.setCheckable(True)
        self.nav_settings_btn.clicked.connect(lambda: self._switch_tab(2))
        self.nav_sr_btn.setCheckable(True)
        self.nav_sr_btn.clicked.connect(lambda: self._switch_tab(1))

        for btn in [self.nav_users_btn, self.nav_sr_btn, self.nav_settings_btn]:
            btn.setObjectName("sidebar_nav")
            sidebar_layout.addWidget(btn)

        sidebar_layout.addStretch()

        # Status indicator
        self.sync_lbl = QLabel("● Live")
        self.sync_lbl.setStyleSheet("color: #10B981; font-size: 11px; padding: 0 20px;")
        sidebar_layout.addWidget(self.sync_lbl)

        logout_btn = QPushButton("🚪  Log Out")
        logout_btn.setStyleSheet("""
            QPushButton {
                background-color: transparent;
                color: #94A3B8;
                border: none;
                text-align: left;
                padding: 10px 20px;
                font-size: 13px;
            }
            QPushButton:hover { color: #EF4444; }
        """)
        logout_btn.clicked.connect(self._logout)
        sidebar_layout.addWidget(logout_btn)

        root.addWidget(sidebar)

        # ── Content area ─────────────────────────────────────────────────────
        self.content = QWidget()
        self.content.setStyleSheet("background-color: #F1F5F9;")
        self.content_layout = QVBoxLayout(self.content)
        self.content_layout.setContentsMargins(24, 24, 24, 24)

        self._build_users_tab()
        self._build_sr_tab()
        self._build_settings_tab()

        self.sr_tab.setVisible(False)
        self.settings_tab.setVisible(False)

        root.addWidget(self.content)

    def _build_users_tab(self):
        self.users_tab = QWidget()
        layout = QVBoxLayout(self.users_tab)
        layout.setSpacing(16)
        layout.setContentsMargins(0, 0, 0, 0)

        # Header
        hdr = QHBoxLayout()
        ttl = QLabel("User Management")
        ttl.setObjectName("section_title")
        hdr.addWidget(ttl)
        hdr.addStretch()
        create_btn = QPushButton("+ Create User")
        create_btn.setObjectName("btn_primary")
        create_btn.clicked.connect(self._open_create_user)
        hdr.addWidget(create_btn)
        layout.addLayout(hdr)

        # Stats row
        self.users_stat = self._make_stat_card("Total Users", "—", "#3B82F6")
        self.admin_stat = self._make_stat_card("Admins",      "—", "#8B5CF6")
        self.mgr_stat   = self._make_stat_card("Managers",    "—", "#F59E0B")
        self.tech_stat  = self._make_stat_card("Technicals",  "—", "#10B981")

        stats_row = QHBoxLayout()
        for w in [self.users_stat, self.admin_stat, self.mgr_stat, self.tech_stat]:
            stats_row.addWidget(w)
        layout.addLayout(stats_row)

        # Users table
        self.users_table = QTableWidget()
        self.users_table.setColumnCount(5)
        self.users_table.setHorizontalHeaderLabels(["Name", "Email", "Role", "Created At", "Actions"])
        self.users_table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.users_table.horizontalHeader().setSectionResizeMode(4, QHeaderView.ResizeMode.Fixed)
        self.users_table.setColumnWidth(4, 160)
        self.users_table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        self.users_table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.users_table.verticalHeader().setVisible(False)
        self.users_table.setAlternatingRowColors(True)
        self.users_table.setStyleSheet("""
            QTableWidget { alternate-background-color: #F8FAFC; }
        """)
        layout.addWidget(self.users_table)

        self.content_layout.addWidget(self.users_tab)

    def _build_sr_tab(self):
        self.sr_tab = QWidget()
        layout = QVBoxLayout(self.sr_tab)
        layout.setSpacing(16)
        layout.setContentsMargins(0, 0, 0, 0)

        hdr = QHBoxLayout()
        ttl = QLabel("All Service Requests")
        ttl.setObjectName("section_title")
        hdr.addWidget(ttl)
        hdr.addStretch()
        layout.addLayout(hdr)

        self.sr_table = QTableWidget()
        self.sr_table.setColumnCount(6)
        self.sr_table.setHorizontalHeaderLabels(["Title", "Type", "Status", "Created By", "Assigned To", "Created At"])
        self.sr_table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.sr_table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        self.sr_table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.sr_table.verticalHeader().setVisible(False)
        self.sr_table.setAlternatingRowColors(True)
        layout.addWidget(self.sr_table)

        self.content_layout.addWidget(self.sr_tab)

    def _make_stat_card(self, label: str, value: str, color: str) -> QFrame:
        card = QFrame()
        card.setObjectName("stat_card")
        card.setStyleSheet(f"""
            QFrame#stat_card {{
                background-color: white;
                border-radius: 10px;
                border: 1px solid #E2E8F0;
                border-top: 4px solid {color};
            }}
        """)
        lay = QVBoxLayout(card)
        lay.setContentsMargins(16, 14, 16, 14)
        lay.setSpacing(4)
        val_lbl = QLabel(value)
        val_lbl.setStyleSheet(f"font-size: 28px; font-weight: bold; color: {color};")
        lbl = QLabel(label)
        lbl.setStyleSheet("font-size: 12px; color: #64748B;")
        lay.addWidget(val_lbl)
        lay.addWidget(lbl)
        card._val_label = val_lbl
        return card


    def _build_settings_tab(self):
        self.settings_tab = QWidget()
        layout = QVBoxLayout(self.settings_tab)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.addWidget(AdminSettingsPanel())
        self.content_layout.addWidget(self.settings_tab)
    def _switch_tab(self, idx: int):
        self.users_tab.setVisible(idx == 0)
        self.sr_tab.setVisible(idx == 1)
        self.nav_users_btn.setChecked(idx == 0)
        self.nav_sr_btn.setChecked(idx == 1)

    def _open_create_user(self):
        dlg = CreateUserDialog(self)
        dlg.user_created.connect(self._refresh_users)
        dlg.exec()

    def _refresh_all(self):
        self._refresh_users()
        self._refresh_srs()

    def _refresh_users(self):
        w = LoadUsersWorker()
        w.done.connect(self._on_users_loaded)
        w.error.connect(self._on_error)
        w.finished.connect(lambda: self._workers.remove(w) if w in self._workers else None)
        self._workers.append(w)
        w.start()

    def _refresh_srs(self):
        w = LoadSRsWorker()
        w.done.connect(self._on_srs_loaded)
        w.error.connect(self._on_error)
        w.finished.connect(lambda: self._workers.remove(w) if w in self._workers else None)
        self._workers.append(w)
        w.start()

    @pyqtSlot(list)
    def _on_users_loaded(self, users: list):
        self._users = users

        # Update stats
        admins   = sum(1 for u in users if u.get("role") == "admin")
        managers = sum(1 for u in users if u.get("role") == "manager")
        techs    = sum(1 for u in users if u.get("role") == "technical")

        self.users_stat._val_label.setText(str(len(users)))
        self.admin_stat._val_label.setText(str(admins))
        self.mgr_stat._val_label.setText(str(managers))
        self.tech_stat._val_label.setText(str(techs))

        # Populate table
        self.users_table.setRowCount(len(users))
        for row, u in enumerate(users):
            role  = u.get("role", "technical")
            items = [
                u.get("name", "—"),
                u.get("email", "—"),
                role,
                format_datetime(u.get("created_at")),
            ]
            for col, text in enumerate(items):
                item = QTableWidgetItem(text)
                item.setFlags(Qt.ItemFlag.ItemIsEnabled | Qt.ItemFlag.ItemIsSelectable)
                if col == 2:  # role column - color-coded
                    color = role_badge_color(role)
                    item.setForeground(QColor(color))
                    item.setFont(QFont("", -1, QFont.Weight.Bold))
                self.users_table.setItem(row, col, item)

            # Actions cell: role selector + save button
            actions_widget = QWidget()
            actions_layout = QHBoxLayout(actions_widget)
            actions_layout.setContentsMargins(4, 2, 4, 2)
            actions_layout.setSpacing(4)

            combo = QComboBox()
            combo.addItems(["technical", "manager", "admin"])
            combo.setCurrentText(role)
            combo.setFixedHeight(28)

            save_btn = QPushButton("Save")
            save_btn.setFixedHeight(28)
            save_btn.setFixedWidth(50)
            save_btn.setStyleSheet("""
                QPushButton {
                    background-color: #3B82F6;
                    color: white;
                    border: none;
                    border-radius: 4px;
                    font-size: 11px;
                    font-weight: bold;
                }
                QPushButton:hover { background-color: #2563EB; }
            """)

            uid = u.get("uid", u.get("id", ""))
            save_btn.clicked.connect(
                lambda checked, u=uid, c=combo: self._save_role(u, c.currentText())
            )

            actions_layout.addWidget(combo)
            actions_layout.addWidget(save_btn)
            self.users_table.setCellWidget(row, 4, actions_widget)
            self.users_table.setRowHeight(row, 44)

    @pyqtSlot(list)
    def _on_srs_loaded(self, srs: list):
        self._srs = srs
        user_map = {u.get("uid", u.get("id", "")): u.get("name", "Unknown") for u in self._users}

        self.sr_table.setRowCount(len(srs))
        for row, sr in enumerate(srs):
            status = sr.get("status", "open")
            items = [
                sr.get("title", "—"),
                sr.get("type", "—").replace("_", " ").title(),
                status.replace("_", " ").title(),
                user_map.get(sr.get("created_by", ""), sr.get("created_by", "—")),
                user_map.get(sr.get("assigned_to", ""), "Unassigned"),
                format_datetime(sr.get("created_at")),
            ]
            for col, text in enumerate(items):
                item = QTableWidgetItem(text)
                item.setFlags(Qt.ItemFlag.ItemIsEnabled | Qt.ItemFlag.ItemIsSelectable)
                if col == 2:
                    item.setForeground(QColor(status_color(status)))
                    item.setFont(QFont("", -1, QFont.Weight.Bold))
                self.sr_table.setItem(row, col, item)
            self.sr_table.setRowHeight(row, 40)

    def _save_role(self, uid: str, role: str):
        w = UpdateRoleWorker(uid, role)
        w.done.connect(lambda: QMessageBox.information(self, "Saved", f"Role updated to '{role}'."))
        w.error.connect(lambda msg: QMessageBox.critical(self, "Error", msg))
        w.finished.connect(lambda: self._workers.remove(w) if w in self._workers else None)
        self._workers.append(w)
        w.start()

    def _on_error(self, msg: str):
        self.sync_lbl.setText("⚠ Sync Error")
        self.sync_lbl.setStyleSheet("color: #EF4444; font-size: 11px; padding: 0 20px;")

    def _logout(self):
        self.stop_polling()
        firebase.logout()
        self.logout_requested.emit()
