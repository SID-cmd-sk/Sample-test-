# ui/technical_dashboard.py
"""
Technical Dashboard:
- View SRs assigned to me
- Create own SR (self-created workflow)
- Update status (open → in_progress → completed)
- Complete SR
"""

from PyQt6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
    QTableWidget, QTableWidgetItem, QHeaderView, QFrame,
    QLineEdit, QComboBox, QDialog, QFormLayout, QMessageBox,
    QTextEdit, QGroupBox
)
from PyQt6.QtCore import Qt, pyqtSignal, QThread, pyqtSlot, QTimer
from PyQt6.QtGui import QColor, QFont

from firebase_client import firebase
from utils.auth import session
from services.email_service import send_email

from utils.helpers import (
    format_datetime, status_color, utc_now_iso,
    validate_required, truncate
)


# ── Workers ───────────────────────────────────────────────────────────────────

class LoadMyDataWorker(QThread):
    done  = pyqtSignal(list, list)   # my_srs, all_users
    error = pyqtSignal(str)

    def run(self):
        try:
            all_srs = firebase.get_collection("service_requests")
            uid     = session.uid
            my_srs  = [
                sr for sr in all_srs
                if sr.get("assigned_to") == uid or sr.get("created_by") == uid
            ]
            users = firebase.get_collection("users")
            self.done.emit(my_srs, users)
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


# ── Create SR Dialog (simplified for technical) ───────────────────────────────

class TechCreateSRDialog(QDialog):
    sr_created = pyqtSignal()

    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("Create Service Request")
        self.setFixedSize(460, 380)
        self._worker = None
        self._build_ui()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(24, 24, 24, 24)

        title = QLabel("📋  Create Service Request")
        title.setStyleSheet("font-size: 16px; font-weight: bold; color: #0F172A;")
        layout.addWidget(title)

        info = QLabel("This SR will be self-created and assigned to you. Managers can monitor it.")
        info.setStyleSheet("font-size: 12px; color: #64748B;")
        info.setWordWrap(True)
        layout.addWidget(info)

        form = QFormLayout()
        form.setSpacing(10)

        self.title_input = QLineEdit()
        self.title_input.setPlaceholderText("Short descriptive title")
        self.title_input.setFixedHeight(36)

        self.desc_input = QTextEdit()
        self.desc_input.setPlaceholderText("Detailed description…")
        self.desc_input.setFixedHeight(100)

        self.priority_combo = QComboBox()
        self.priority_combo.addItems(["low", "medium", "high"])
        self.priority_combo.setCurrentText("medium")
        self.priority_combo.setFixedHeight(36)

        form.addRow("Title *",       self.title_input)
        form.addRow("Description *", self.desc_input)
        form.addRow("Priority",      self.priority_combo)
        layout.addLayout(form)

        self.error_lbl = QLabel("")
        self.error_lbl.setStyleSheet("color: #EF4444; font-size: 12px;")
        self.error_lbl.setVisible(False)
        layout.addWidget(self.error_lbl)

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

        now = utc_now_iso()
        data = {
            "title":       title,
            "description": desc,
            "created_by":  session.uid,
            "assigned_to": session.uid,   # self-assigned
            "type":        "self_created",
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


# ── SR Update Dialog ──────────────────────────────────────────────────────────

class TechUpdateDialog(QDialog):
    updated = pyqtSignal()

    def __init__(self, sr: dict, users: list, parent=None):
        super().__init__(parent)
        self.sr    = sr
        self.users = users
        self.setWindowTitle(f"Update SR — {sr.get('title', '')}")
        self.setFixedSize(480, 420)
        self._worker = None
        self._build_ui()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        layout.setSpacing(12)
        layout.setContentsMargins(24, 24, 24, 24)

        # Title
        title_lbl = QLabel(self.sr.get("title", "—"))
        title_lbl.setStyleSheet("font-size: 16px; font-weight: bold; color: #0F172A;")
        title_lbl.setWordWrap(True)
        layout.addWidget(title_lbl)

        # Current status badge
        current_status = self.sr.get("status", "open")
        status_lbl = QLabel(f"Current Status: {current_status.replace('_', ' ').upper()}")
        status_lbl.setStyleSheet(f"""
            color: white; background-color: {status_color(current_status)};
            border-radius: 4px; padding: 4px 12px;
            font-size: 12px; font-weight: bold;
        """)
        layout.addWidget(status_lbl)

        # Description
        grp = QGroupBox("Description")
        g_lay = QVBoxLayout(grp)
        desc = QLabel(self.sr.get("description", "—"))
        desc.setWordWrap(True)
        desc.setStyleSheet("color: #374151; font-size: 12px;")
        g_lay.addWidget(desc)
        layout.addWidget(grp)

        # Update section
        upd_grp = QGroupBox("Update Status")
        upd_lay = QFormLayout(upd_grp)

        self.status_combo = QComboBox()
        # Technical can move to: in_progress or completed (not closed)
        allowed_next = {
            "open":        ["in_progress"],
            "in_progress": ["in_progress", "completed"],
            "completed":   ["completed"],
            "closed":      ["closed"],
        }
        for s in allowed_next.get(current_status, ["in_progress", "completed"]):
            self.status_combo.addItem(s.replace("_", " ").title(), s)
        self.status_combo.setFixedHeight(36)

        self.notes_input = QTextEdit()
        self.notes_input.setPlaceholderText("Add a progress note or resolution details…")
        self.notes_input.setFixedHeight(80)

        upd_lay.addRow("New Status:", self.status_combo)
        upd_lay.addRow("Notes:",      self.notes_input)
        layout.addWidget(upd_grp)

        # Timestamps
        info_lay = QFormLayout()
        info_lay.addRow("Created At:", QLabel(format_datetime(self.sr.get("created_at"))))
        info_lay.addRow("Updated At:", QLabel(format_datetime(self.sr.get("updated_at"))))
        layout.addLayout(info_lay)

        # Buttons
        btn_row = QHBoxLayout()
        cancel_btn = QPushButton("Cancel")
        cancel_btn.setObjectName("btn_secondary")
        cancel_btn.clicked.connect(self.reject)

        self.save_btn = QPushButton("Update Status")
        self.save_btn.setObjectName("btn_primary")
        self.save_btn.clicked.connect(self._save)

        btn_row.addWidget(cancel_btn)
        btn_row.addWidget(self.save_btn)
        layout.addLayout(btn_row)

    def _save(self):
        new_status = self.status_combo.currentData()
        notes      = self.notes_input.toPlainText().strip()
        updates    = {
            "status":     new_status,
            "notes":      notes,
            "updated_at": utc_now_iso(),
        }
        if new_status == "completed":
            updates["completed_at"] = utc_now_iso()

        self.save_btn.setEnabled(False)
        self.save_btn.setText("Saving…")
        self._worker = UpdateSRWorker(self.sr["id"], updates)
        self._worker.done.connect(lambda: (self.updated.emit(), self.accept()))
        self._worker.error.connect(lambda msg: (
            QMessageBox.critical(self, "Error", msg),
            self.save_btn.setEnabled(True),
            self.save_btn.setText("Update Status"),
        ))
        self._worker.start()


# ── Technical Dashboard ───────────────────────────────────────────────────────

class TechnicalDashboard(QWidget):
    logout_requested = pyqtSignal()

    def __init__(self):
        super().__init__()
        self._srs:   list[dict] = []
        self._users: list[dict] = []
        self._poll_timer = QTimer()
        self._poll_timer.setInterval(3000)
        self._poll_timer.timeout.connect(self._refresh)
        self._workers = []
        self._current_filter = "all"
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

        role_lbl = QLabel(f"Technical  •  {session.name}")
        role_lbl.setStyleSheet("color: #94A3B8; font-size: 11px; padding: 0 20px; margin-bottom: 16px;")
        sb_lay.addWidget(role_lbl)

        self.nav_all_btn   = QPushButton("📋  My SRs")
        self.nav_open_btn  = QPushButton("🔵  Open")
        self.nav_prog_btn  = QPushButton("🟡  In Progress")
        self.nav_done_btn  = QPushButton("🟢  Completed")

        self.nav_all_btn.setCheckable(True)
        self.nav_all_btn.setChecked(True)
        self._nav_btns = [self.nav_all_btn, self.nav_open_btn, self.nav_prog_btn, self.nav_done_btn]
        for btn in self._nav_btns:
            btn.setCheckable(True)

        self.nav_all_btn.clicked.connect(lambda: self._set_filter("all"))
        self.nav_open_btn.clicked.connect(lambda: self._set_filter("open"))
        self.nav_prog_btn.clicked.connect(lambda: self._set_filter("in_progress"))
        self.nav_done_btn.clicked.connect(lambda: self._set_filter("completed"))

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

        # ── Content ───────────────────────────────────────────────────────────
        content = QWidget()
        content.setStyleSheet("background-color: #F1F5F9;")
        c_lay = QVBoxLayout(content)
        c_lay.setContentsMargins(24, 24, 24, 24)
        c_lay.setSpacing(16)

        # Header
        hdr = QHBoxLayout()
        self.page_title = QLabel("My Service Requests")
        self.page_title.setObjectName("section_title")
        hdr.addWidget(self.page_title)
        hdr.addStretch()
        create_btn = QPushButton("+ New SR")
        help_btn = QPushButton("Request Help")
        help_btn.setObjectName("btn_secondary")
        help_btn.clicked.connect(self._request_help)
        create_btn.setObjectName("btn_primary")
        create_btn.clicked.connect(self._open_create)
        hdr.addWidget(help_btn)
        hdr.addWidget(create_btn)
        c_lay.addLayout(hdr)

        # Stats
        self.stat_total = self._make_stat("My SRs", "—", "#3B82F6")
        self.stat_open  = self._make_stat("Open",   "—", "#F59E0B")
        self.stat_prog  = self._make_stat("In Progress", "—", "#8B5CF6")
        self.stat_done  = self._make_stat("Completed",   "—", "#10B981")

        stats_row = QHBoxLayout()
        for w in [self.stat_total, self.stat_open, self.stat_prog, self.stat_done]:
            stats_row.addWidget(w)
        c_lay.addLayout(stats_row)

        # Table
        self.sr_table = QTableWidget()
        self.sr_table.setColumnCount(6)
        self.sr_table.setHorizontalHeaderLabels(
            ["Title", "Type", "Priority", "Status", "Updated At", "Actions"]
        )
        self.sr_table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.Stretch)
        self.sr_table.horizontalHeader().setSectionResizeMode(5, QHeaderView.ResizeMode.Fixed)
        self.sr_table.setColumnWidth(5, 160)
        self.sr_table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
        self.sr_table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
        self.sr_table.verticalHeader().setVisible(False)
        self.sr_table.setAlternatingRowColors(True)
        c_lay.addWidget(self.sr_table)

        root.addWidget(content)


    def _request_help(self):
        recipients = [u.get("email") for u in self._users if u.get("role") in ("admin", "manager") and u.get("email")]
        if not recipients:
            QMessageBox.warning(self, "No recipients", "No admin/manager emails found.")
            return
        subject = f"Help request from {session.name}"
        body = "Technical user requested assistance from dashboard."
        try:
            for email in recipients:
                send_email(subject, body, email)
            QMessageBox.information(self, "Sent", "Help request email sent successfully.")
        except Exception as e:
            QMessageBox.critical(self, "Email Failed", f"Could not send help request: {e}")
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

    def _set_filter(self, status: str):
        self._current_filter = status
        for btn in self._nav_btns:
            btn.setChecked(False)
        idx = {"all": 0, "open": 1, "in_progress": 2, "completed": 3}.get(status, 0)
        self._nav_btns[idx].setChecked(True)
        self.page_title.setText(
            "My Service Requests" if status == "all"
            else status.replace("_", " ").title() + " SRs"
        )
        self._apply_filter()

    def _apply_filter(self):
        status = self._current_filter
        filtered = [
            sr for sr in self._srs
            if status == "all" or sr.get("status") == status
        ]
        self._populate_table(filtered)

    def _populate_table(self, srs: list):
        self.sr_table.setRowCount(len(srs))
        for row, sr in enumerate(srs):
            status   = sr.get("status", "open")
            priority = sr.get("priority", "medium")
            sr_type  = sr.get("type", "self_created")

            is_mine = sr.get("created_by") == session.uid
            type_disp = ("🖊 Self-created" if sr_type == "self_created"
                         else "📤 Assigned")

            cells = [
                truncate(sr.get("title", "—"), 45),
                type_disp,
                priority.capitalize(),
                status.replace("_", " ").title(),
                format_datetime(sr.get("updated_at")),
            ]
            for col, text in enumerate(cells):
                item = QTableWidgetItem(text)
                item.setFlags(Qt.ItemFlag.ItemIsEnabled | Qt.ItemFlag.ItemIsSelectable)
                if col == 3:
                    item.setForeground(QColor(status_color(status)))
                    item.setFont(QFont("", -1, QFont.Weight.Bold))
                self.sr_table.setItem(row, col, item)

            # Actions column
            actions_w = QWidget()
            a_lay = QHBoxLayout(actions_w)
            a_lay.setContentsMargins(4, 2, 4, 2)
            a_lay.setSpacing(4)

            # Update status button
            if status not in ("completed", "closed"):
                update_btn = QPushButton("✏ Update")
                update_btn.setFixedHeight(28)
                update_btn.setStyleSheet("""
                    QPushButton {
                        background-color: #8B5CF6; color: white;
                        border: none; border-radius: 4px;
                        font-size: 11px; font-weight: bold; padding: 0 8px;
                    }
                    QPushButton:hover { background-color: #7C3AED; }
                """)
                update_btn.clicked.connect(lambda _, s=sr: self._open_update(s))
                a_lay.addWidget(update_btn)

                # Quick "Start" button if open
                if status == "open":
                    start_btn = QPushButton("▶")
                    start_btn.setFixedHeight(28)
                    start_btn.setFixedWidth(30)
                    start_btn.setToolTip("Start — move to In Progress")
                    start_btn.setStyleSheet("""
                        QPushButton {
                            background-color: #F59E0B; color: white;
                            border: none; border-radius: 4px; font-size: 12px;
                        }
                        QPushButton:hover { background-color: #D97706; }
                    """)
                    start_btn.clicked.connect(lambda _, s=sr: self._quick_start(s))
                    a_lay.addWidget(start_btn)

                # Quick "Complete" button
                if status == "in_progress":
                    done_btn = QPushButton("✅")
                    done_btn.setFixedHeight(28)
                    done_btn.setFixedWidth(30)
                    done_btn.setToolTip("Mark as Completed")
                    done_btn.setStyleSheet("""
                        QPushButton {
                            background-color: #10B981; color: white;
                            border: none; border-radius: 4px; font-size: 12px;
                        }
                        QPushButton:hover { background-color: #059669; }
                    """)
                    done_btn.clicked.connect(lambda _, s=sr: self._quick_complete(s))
                    a_lay.addWidget(done_btn)
            else:
                done_lbl = QLabel("Completed ✓" if status == "completed" else "Closed")
                done_lbl.setStyleSheet(f"color: {status_color(status)}; font-size: 11px; font-weight: bold; padding: 0 6px;")
                a_lay.addWidget(done_lbl)

            self.sr_table.setCellWidget(row, 5, actions_w)
            self.sr_table.setRowHeight(row, 44)

    def _refresh(self):
        w = LoadMyDataWorker()
        w.done.connect(self._on_data_loaded)
        w.error.connect(self._on_error)
        w.finished.connect(lambda: self._workers.remove(w) if w in self._workers else None)
        self._workers.append(w)
        w.start()

    @pyqtSlot(list, list)
    def _on_data_loaded(self, my_srs: list, users: list):
        self._srs   = my_srs
        self._users = users
        self.sync_lbl.setText("● Live")
        self.sync_lbl.setStyleSheet("color: #10B981; font-size: 11px; padding: 0 20px;")

        total = len(my_srs)
        open_c = sum(1 for s in my_srs if s.get("status") == "open")
        prog_c = sum(1 for s in my_srs if s.get("status") == "in_progress")
        done_c = sum(1 for s in my_srs if s.get("status") == "completed")

        self.stat_total._val_label.setText(str(total))
        self.stat_open._val_label.setText(str(open_c))
        self.stat_prog._val_label.setText(str(prog_c))
        self.stat_done._val_label.setText(str(done_c))

        self._apply_filter()

    def _on_error(self, msg: str):
        self.sync_lbl.setText("⚠ Sync Error")
        self.sync_lbl.setStyleSheet("color: #EF4444; font-size: 11px; padding: 0 20px;")

    def _open_create(self):
        dlg = TechCreateSRDialog(self)
        dlg.sr_created.connect(self._refresh)
        dlg.exec()

    def _open_update(self, sr: dict):
        dlg = TechUpdateDialog(sr, self._users, self)
        dlg.updated.connect(self._refresh)
        dlg.exec()

    def _quick_start(self, sr: dict):
        w = UpdateSRWorker(sr["id"], {"status": "in_progress", "updated_at": utc_now_iso()})
        w.done.connect(self._refresh)
        w.error.connect(lambda msg: QMessageBox.critical(self, "Error", msg))
        self._workers.append(w)
        w.start()

    def _quick_complete(self, sr: dict):
        reply = QMessageBox.question(
            self, "Complete SR", f"Mark '{sr.get('title', '')}' as completed?",
            QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No
        )
        if reply == QMessageBox.StandardButton.Yes:
            updates = {
                "status":       "completed",
                "updated_at":   utc_now_iso(),
                "completed_at": utc_now_iso(),
            }
            w = UpdateSRWorker(sr["id"], updates)
            w.done.connect(self._refresh)
            w.error.connect(lambda msg: QMessageBox.critical(self, "Error", msg))
            self._workers.append(w)
            w.start()

    def _logout(self):
        self.stop_polling()
        firebase.logout()
        self.logout_requested.emit()
