# ui/manager_dashboard.py
"""
Manager Dashboard:
- View all SRs
- Create SR
- Assign SR to technical users
- Monitor progress
- Close SR
"""

from PyQt6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QTableWidget, QTableWidgetItem, QHeaderView, QFrame,
    QLineEdit, QComboBox, QDialog, QFormLayout, QMessageBox,
    QTextEdit, QSizePolicy, QScrollArea, QGroupBox, QDialogButtonBox
)
from PyQt6.QtCore import Qt, pyqtSignal, QThread, pyqtSlot, QTimer
from PyQt6.QtGui import QColor, QFont

from firebase_client import firebase, FirebaseNetworkError
from utils.auth import session
from utils.helpers import (
    format_datetime, status_color, utc_now_iso,
    validate_required, truncate
)


# ── Workers ───────────────────────────────────────────────────────────────────

class LoadDataWorker(QThread):
    done  = pyqtSignal(list, list)   # srs, users
    error = pyqtSignal(str)

    def run(self):
        try:
            srs   = firebase.get_collection("service_requests")
            users = firebase.get_collection("users")
            self.done.emit(srs, users)
        except Exception as e:
            self.error.emit(str(e))


class CreateSRWorker(QThread):
    done  = pyqtSignal()
    error = pyqtSignal(str)

    def __init__(self, data: dict):
        super().__init__()
        self.data = data

    def run(self):
        try:
            firebase.create_document("service_requests", self.data)
            self.done.emit()
        except Exception as e:
            self.error.emit(str(e))


class UpdateSRWorker(QThread):
    done  = pyqtSignal()
    error = pyqtSignal(str)

    def __init__(self, sr_id: str, updates: dict):
        super().__init__()
        self.sr_id, self.updates = sr_id, updates

    def run(self):
        try:
            firebase.update_document("service_requests", self.sr_id, self.updates)
            self.done.emit()
        except Exception as e:
            self.error.emit(str(e))


# ── Create/Assign SR Dialog ───────────────────────────────────────────────────

class CreateSRDialog(QDialog):
    sr_created = pyqtSignal()

    def __init__(self, technical_users: list, parent=None):
        super().__init__(parent)
        self.technical_users = technical_users
        self.setWindowTitle("Create Service Request")
        self.setFixedSize(500, 480)
        self._worker = None
        self._build_ui()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(24, 24, 24, 24)

        title = QLabel("📋  Create Service Request")
        title.setStyleSheet("font-size: 16px; font-weight: bold; color: #0F172A;")
        layout.addWidget(title)

        form = QFormLayout()
        form.setSpacing(10)
        form.setLabelAlignment(Qt.AlignmentFlag.AlignRight)

        self.title_input = QLineEdit()
        self.title_input.setPlaceholderText("Short descriptive title")
        self.title_input.setFixedHeight(36)

        self.desc_input = QTextEdit()
        self.desc_input.setPlaceholderText("Detailed description of the issue or task…")
        self.desc_input.setFixedHeight(90)

        self.assign_combo = QComboBox()
        self.assign_combo.addItem("— Unassigned (Self-created) —", "")
        for u in self.technical_users:
            uid  = u.get("uid", u.get("id", ""))
            name = u.get("name", u.get("email", uid))
            self.assign_combo.addItem(name, uid)
        self.assign_combo.setFixedHeight(36)

        self.priority_combo = QComboBox()
        self.priority_combo.addItems(["low", "medium", "high"])
        self.priority_combo.setCurrentText("medium")
        self.priority_combo.setFixedHeight(36)

        form.addRow("Title *",       self.title_input)
        form.addRow("Description *", self.desc_input)
        form.addRow("Assign To",     self.assign_combo)
        form.addRow("Priority",      self.priority_combo)
        layout.addLayout(form)

        self.error_lbl = QLabel("")
        self.error_lbl.setStyleSheet("color: #EF4444; font-size: 12px;")
        self.error_lbl.setVisible(False)
        layout.addWidget(self.error_lbl)

        # Buttons
        btn_row = QHBoxLayout()
        cancel_btn = QPushButton("Cancel")
        cancel_btn.setObjectName("btn_secondary")
        cancel_btn.clicked.connect(self.reject)

        self.submit_btn = QPushButton("Create SR")
        self.submit_btn.setObjectName("btn_primary")
        self.submit_btn.clicked.connect(self._submit)

        btn_row.addWidget(cancel_btn)
        btn_row.addWidget(self.submit_btn)
        layout.addLayout(btn_row)

    def _submit(self):
        title = self.title_input.text().strip()
        desc  = self.desc_input.toPlainText().strip()
        ok, msg = validate_required(title, "Title")
        if not ok:
            return self._show_error(msg)
        ok, msg = validate_required(desc, "Description")
        if not ok:
            return self._show_error(msg)

        assigned_uid = self.assign_combo.currentData()
        sr_type = "manager_assigned" if assigned_uid else "self_created"

        now = utc_now_iso()
        data = {
            "title":       title,
            "description": desc,
            "created_by":  session.uid,
            "assigned_to": assigned_uid,
            "type":        sr_type,
            "status":      "open",
            "priority":    self.priority_combo.currentText(),
            "created_at":  now,
            "updated_at":  now,
        }

        self.submit_btn.setEnabled(False)
        self.submit_btn.setText("Creating…")
        self._worker = CreateSRWorker(data)
        self._worker.done.connect(lambda: (self.sr_created.emit(), self.accept()))
        self._worker.error.connect(self._on_error)
        self._worker.start()

    def _on_error(self, msg):
        self.submit_btn.setEnabled(True)
        self.submit_btn.setText("Create SR")
        self._show_error(msg)

    def _show_error(self, msg):
        self.error_lbl.setText(f"⚠ {msg}")
        self.error_lbl.setVisible(True)


# ── SR Detail / Assign Dialog ─────────────────────────────────────────────────

class SRDetailDialog(QDialog):
    sr_updated = pyqtSignal()

    def __init__(self, sr: dict, users: list, parent=None):
        super().__init__(parent)
        self.sr      = sr
        self.users   = users
        self.setWindowTitle(f"SR Detail — {sr.get('title', '')}")
        self.setMinimumSize(520, 440)
        self._worker = None
        self._build_ui()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(24, 24, 24, 24)

        # Title
        title_lbl = QLabel(self.sr.get("title", "—"))
        title_lbl.setStyleSheet("font-size: 17px; font-weight: bold; color: #0F172A;")
        title_lbl.setWordWrap(True)
        layout.addWidget(title_lbl)

        # Meta row
        meta = QHBoxLayout()
        status = self.sr.get("status", "open")
        status_lbl = QLabel(status.replace("_", " ").upper())
        status_lbl.setStyleSheet(f"""
            color: white;
            background-color: {status_color(status)};
            border-radius: 4px;
            padding: 2px 10px;
            font-size: 11px;
            font-weight: bold;
        """)
        priority = self.sr.get("priority", "medium")
        priority_lbl = QLabel(priority.capitalize())
        priority_lbl.setStyleSheet("""
            color: #F59E0B; background-color: #FEF3C7;
            border-radius: 4px; padding: 2px 10px;
            font-size: 11px; font-weight: bold;
        """)
        meta.addWidget(status_lbl)
        meta.addWidget(priority_lbl)
        meta.addStretch()
        layout.addLayout(meta)

        # Description
        desc_group = QGroupBox("Description")
        desc_lay = QVBoxLayout(desc_group)
        desc_text = QLabel(self.sr.get("description", "—"))
        desc_text.setWordWrap(True)
        desc_text.setStyleSheet("color: #374151;")
        desc_lay.addWidget(desc_text)
        layout.addWidget(desc_group)

        # Assignment group (manager can change)
        assign_group = QGroupBox("Assignment & Actions")
        assign_lay = QFormLayout(assign_group)

        self.assign_combo = QComboBox()
        self.assign_combo.addItem("— Unassigned —", "")
        user_map = {}
        for u in self.users:
            uid  = u.get("uid", u.get("id", ""))
            name = u.get("name", u.get("email", uid))
            role = u.get("role", "")
            if role in ("technical", "manager"):
                self.assign_combo.addItem(f"{name} ({role})", uid)
            user_map[uid] = name

        current_assigned = self.sr.get("assigned_to", "")
        for i in range(self.assign_combo.count()):
            if self.assign_combo.itemData(i) == current_assigned:
                self.assign_combo.setCurrentIndex(i)
                break

        assign_lay.addRow("Assigned To:", self.assign_combo)

        # Info rows
        created_by_name = user_map.get(self.sr.get("created_by", ""), "—")
        assign_lay.addRow("Created By:", QLabel(created_by_name))
        assign_lay.addRow("Created At:", QLabel(format_datetime(self.sr.get("created_at"))))
        assign_lay.addRow("Updated At:", QLabel(format_datetime(self.sr.get("updated_at"))))

        layout.addWidget(assign_group)

        # Action buttons
        btn_row = QHBoxLayout()
        close_btn = QPushButton("Close Dialog")
        close_btn.setObjectName("btn_secondary")
        close_btn.clicked.connect(self.reject)

        save_assign_btn = QPushButton("💾 Save Assignment")
        save_assign_btn.setObjectName("btn_primary")
        save_assign_btn.clicked.connect(self._save_assignment)

        status = self.sr.get("status", "open")
        if status not in ("closed", "completed"):
            close_sr_btn = QPushButton("✅ Close SR")
            close_sr_btn.setObjectName("btn_success")
            close_sr_btn.clicked.connect(self._close_sr)
            btn_row.addWidget(close_sr_btn)

        btn_row.addWidget(close_btn)
        btn_row.addWidget(save_assign_btn)
        layout.addLayout(btn_row)

    def _save_assignment(self):
        assigned_uid = self.assign_combo.currentData()
        updates = {
            "assigned_to": assigned_uid,
            "updated_at":  utc_now_iso(),
        }
        self._update(updates, "Assignment saved.")

    def _close_sr(self):
        reply = QMessageBox.question(
            self, "Close SR", "Are you sure you want to close this service request?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No
        )
        if reply == QMessageBox.StandardButton.Yes:
            self._update({"status": "closed", "updated_at": utc_now_iso()}, "SR closed.")

    def _update(self, updates: dict, success_msg: str):
        sr_id = self.sr.get("id", "")
        self._worker = UpdateSRWorker(sr_id, updates)
        self._worker.done.connect(lambda: (
            QMessageBox.information(self, "Saved", success_msg),
            self.sr_updated.emit(),
            self.accept()
        ))
        self._worker.error.connect(lambda msg: QMessageBox.critical(self, "Error", msg))
        self._worker.start()


# ── Manager Dashboard ─────────────────────────────────────────────────────────

class ManagerDashboard(QWidget):
    logout_requested = pyqtSignal()

    def __init__(self):
        super().__init__()
        self._srs: list[dict] = []
        self._users: list[dict] = []
        self._poll_timer = QTimer()
        self._poll_timer.setInterval(3000)
        self._poll_timer.timeout.connect(self._refresh)
        self._workers = []
        self._build_ui()

    def start_polling(self):
        self._refresh()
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
        sb_lay = QVBoxLayout(sidebar)
        sb_lay.setContentsMargins(0, 20, 0, 20)
        sb_lay.setSpacing(4)

        brand = QLabel("🛠  SR Manager")
        brand.setStyleSheet("color: white; font-size: 16px; font-weight: bold; padding: 0 20px; margin-bottom: 8px;")
        sb_lay.addWidget(brand)

        role_lbl = QLabel(f"Manager  •  {session.name}")
        role_lbl.setStyleSheet("color: #94A3B8; font-size: 11px; padding: 0 20px; margin-bottom: 16px;")
        sb_lay.addWidget(role_lbl)

        self.nav_all_btn   = QPushButton("📋  All SRs")
        self.nav_open_btn  = QPushButton("🔵  Open SRs")
        self.nav_prog_btn  = QPushButton("🟡  In Progress")
        self.nav_done_btn  = QPushButton("🟢  Completed")
        self.nav_close_btn = QPushButton("⚫  Closed")

        self.nav_all_btn.setCheckable(True)
        self.nav_all_btn.setChecked(True)
        for btn in [self.nav_open_btn, self.nav_prog_btn, self.nav_done_btn, self.nav_close_btn]:
            btn.setCheckable(True)

        self.nav_all_btn.clicked.connect(lambda: self._filter("all"))
        self.nav_open_btn.clicked.connect(lambda: self._filter("open"))
        self.nav_prog_btn.clicked.connect(lambda: self._filter("in_progress"))
        self.nav_done_btn.clicked.connect(lambda: self._filter("completed"))
        self.nav_close_btn.clicked.connect(lambda: self._filter("closed"))

        self._nav_btns = [self.nav_all_btn, self.nav_open_btn, self.nav_prog_btn,
                          self.nav_done_btn, self.nav_close_btn]
        for btn in self._nav_btns:
            sb_lay.addWidget(btn)

        sb_lay.addStretch()

        self.sync_lbl = QLabel("● Live")
        self.sync_lbl.setStyleSheet("color: #10B981; font-size: 11px; padding: 0 20px;")
        sb_lay.addWidget(self.sync_lbl)

        logout_btn = QPushButton("🚪  Log Out")
        logout_btn.setStyleSheet("""
            QPushButton { background: transparent; color: #94A3B8; border: none;
                          text-align: left; padding: 10px 20px; font-size: 13px; }
            QPushButton:hover { color: #EF4444; }
        """)
        logout_btn.clicked.connect(self._logout)
        sb_lay.addWidget(logout_btn)

        root.addWidget(sidebar)

        # ── Main content ─────────────────────────────────────────────────────
        content = QWidget()
        content.setStyleSheet("background-color: #F1F5F9;")
        content_lay = QVBoxLayout(content)
        content_lay.setContentsMargins(24, 24, 24, 24)
        content_lay.setSpacing(16)

        # Header
        hdr = QHBoxLayout()
        self.page_title = QLabel("All Service Requests")
        self.page_title.setObjectName("section_title")
        hdr.addWidget(self.page_title)
        hdr.addStretch()

        create_btn = QPushButton("+ New SR")
        create_btn.setObjectName("btn_primary")
        create_btn.clicked.connect(self._open_create_sr)
        hdr.addWidget(create_btn)
        content_lay.addLayout(hdr)

        # Stats
        self.stat_all  = self._make_stat("Total", "—", "#3B82F6")
        self.stat_open = self._make_stat("Open",  "—", "#F59E0B")
        self.stat_prog = self._make_stat("In Progress", "—", "#8B5CF6")
        self.stat_done = self._make_stat("Completed",   "—", "#10B981")
        self.stat_closed = self._make_stat("Closed",    "—", "#6B7280")

        stats_row = QHBoxLayout()
        for w in [self.stat_all, self.stat_open, self.stat_prog, self.stat_done, self.stat_closed]:
            stats_row.addWidget(w)
        content_lay.addLayout(stats_row)

        # Search bar
        search_row = QHBoxLayout()
        self.search_input = QLineEdit()
        self.search_input.setPlaceholderText("🔍  Search by title or description…")
        self.search_input.setFixedHeight(36)
        self.search_input.textChanged.connect(self._apply_filter)
        search_row.addWidget(self.search_input)
        content_lay.addLayout(search_row)

        # SR table
        self.sr_table = QTableWidget()
        self.sr_table.setColumnCount(7)
        self.sr_table.setHorizontalHeaderLabels(
            ["Title", "Type", "Priority", "Status", "Assigned To", "Created At", "Actions"]
        )
        self.sr_table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.sr_table.horizontalHeader().setSectionResizeMode(6, QHeaderView.ResizeMode.Fixed)
        self.sr_table.setColumnWidth(6, 130)
        self.sr_table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        self.sr_table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.sr_table.verticalHeader().setVisible(False)
        self.sr_table.setAlternatingRowColors(True)
        content_lay.addWidget(self.sr_table)

        root.addWidget(content)
        self._current_filter = "all"

    def _make_stat(self, label, value, color):
        card = QFrame()
        card.setObjectName("stat_card")
        card.setStyleSheet(f"""
            QFrame#stat_card {{
                background-color: white; border-radius: 10px;
                border: 1px solid #E2E8F0; border-top: 4px solid {color};
            }}
        """)
        lay = QVBoxLayout(card)
        lay.setContentsMargins(14, 12, 14, 12)
        lay.setSpacing(3)
        val_lbl = QLabel(value)
        val_lbl.setStyleSheet(f"font-size: 24px; font-weight: bold; color: {color};")
        lbl = QLabel(label)
        lbl.setStyleSheet("font-size: 11px; color: #64748B;")
        lay.addWidget(val_lbl)
        lay.addWidget(lbl)
        card._val_label = val_lbl
        return card

    def _filter(self, status: str):
        self._current_filter = status
        for btn in self._nav_btns:
            btn.setChecked(False)
        mapping = {"all": 0, "open": 1, "in_progress": 2, "completed": 3, "closed": 4}
        self._nav_btns[mapping.get(status, 0)].setChecked(True)
        self.page_title.setText(status.replace("_", " ").title() + " Service Requests"
                                 if status != "all" else "All Service Requests")
        self._apply_filter()

    def _apply_filter(self):
        search  = self.search_input.text().strip().lower()
        status  = self._current_filter
        user_map = {u.get("uid", u.get("id", "")): u.get("name", "—") for u in self._users}

        filtered = [
            sr for sr in self._srs
            if (status == "all" or sr.get("status") == status)
            and (not search or search in sr.get("title", "").lower()
                 or search in sr.get("description", "").lower())
        ]
        self._populate_table(filtered, user_map)

    def _populate_table(self, srs: list, user_map: dict):
        self.sr_table.setRowCount(len(srs))
        for row, sr in enumerate(srs):
            status   = sr.get("status", "open")
            priority = sr.get("priority", "medium")

            cells = [
                truncate(sr.get("title", "—"), 45),
                sr.get("type", "—").replace("_", " ").title(),
                priority.capitalize(),
                status.replace("_", " ").title(),
                user_map.get(sr.get("assigned_to", ""), "Unassigned"),
                format_datetime(sr.get("created_at")),
            ]
            for col, text in enumerate(cells):
                item = QTableWidgetItem(text)
                item.setFlags(Qt.ItemFlag.ItemIsEnabled | Qt.ItemFlag.ItemIsSelectable)
                if col == 3:
                    item.setForeground(QColor(status_color(status)))
                    item.setFont(QFont("", -1, QFont.Weight.Bold))
                self.sr_table.setItem(row, col, item)

            # Actions
            actions_w = QWidget()
            a_lay = QHBoxLayout(actions_w)
            a_lay.setContentsMargins(4, 2, 4, 2)
            a_lay.setSpacing(4)

            detail_btn = QPushButton("📂 Open")
            detail_btn.setFixedHeight(28)
            detail_btn.setStyleSheet("""
                QPushButton {
                    background-color: #3B82F6; color: white;
                    border: none; border-radius: 4px;
                    font-size: 11px; font-weight: bold; padding: 0 8px;
                }
                QPushButton:hover { background-color: #2563EB; }
            """)
            detail_btn.clicked.connect(lambda _, s=sr: self._open_detail(s))
            a_lay.addWidget(detail_btn)

            if status not in ("closed",):
                close_btn = QPushButton("✅")
                close_btn.setFixedHeight(28)
                close_btn.setFixedWidth(30)
                close_btn.setToolTip("Close SR")
                close_btn.setStyleSheet("""
                    QPushButton {
                        background-color: #10B981; color: white;
                        border: none; border-radius: 4px; font-size: 13px;
                    }
                    QPushButton:hover { background-color: #059669; }
                """)
                close_btn.clicked.connect(lambda _, s=sr: self._quick_close(s))
                a_lay.addWidget(close_btn)

            self.sr_table.setCellWidget(row, 6, actions_w)
            self.sr_table.setRowHeight(row, 44)

    def _refresh(self):
        w = LoadDataWorker()
        w.done.connect(self._on_data_loaded)
        w.error.connect(self._on_error)
        w.finished.connect(lambda: self._workers.remove(w) if w in self._workers else None)
        self._workers.append(w)
        w.start()

    @pyqtSlot(list, list)
    def _on_data_loaded(self, srs: list, users: list):
        self._srs   = srs
        self._users = users
        self.sync_lbl.setText("● Live")
        self.sync_lbl.setStyleSheet("color: #10B981; font-size: 11px; padding: 0 20px;")

        total   = len(srs)
        open_c  = sum(1 for s in srs if s.get("status") == "open")
        prog_c  = sum(1 for s in srs if s.get("status") == "in_progress")
        done_c  = sum(1 for s in srs if s.get("status") == "completed")
        closed_c = sum(1 for s in srs if s.get("status") == "closed")

        self.stat_all._val_label.setText(str(total))
        self.stat_open._val_label.setText(str(open_c))
        self.stat_prog._val_label.setText(str(prog_c))
        self.stat_done._val_label.setText(str(done_c))
        self.stat_closed._val_label.setText(str(closed_c))

        self._apply_filter()

    def _on_error(self, msg: str):
        self.sync_lbl.setText("⚠ Sync Error")
        self.sync_lbl.setStyleSheet("color: #EF4444; font-size: 11px; padding: 0 20px;")

    def _open_create_sr(self):
        tech_users = [u for u in self._users if u.get("role") in ("technical", "manager")]
        dlg = CreateSRDialog(tech_users, self)
        dlg.sr_created.connect(self._refresh)
        dlg.exec()

    def _open_detail(self, sr: dict):
        dlg = SRDetailDialog(sr, self._users, self)
        dlg.sr_updated.connect(self._refresh)
        dlg.exec()

    def _quick_close(self, sr: dict):
        reply = QMessageBox.question(
            self, "Close SR", f"Close SR: '{sr.get('title', '')}'?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No
        )
        if reply == QMessageBox.StandardButton.Yes:
            w = UpdateSRWorker(sr["id"], {"status": "closed", "updated_at": utc_now_iso()})
            w.done.connect(self._refresh)
            w.error.connect(lambda msg: QMessageBox.critical(self, "Error", msg))
            self._workers.append(w)
            w.start()

    def _logout(self):
        self.stop_polling()
        firebase.logout()
        self.logout_requested.emit()
