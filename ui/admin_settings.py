from PyQt6.QtWidgets import QWidget, QVBoxLayout, QFormLayout, QLineEdit, QTextEdit, QPushButton, QMessageBox

from services.config_service import global_config


class AdminSettingsPanel(QWidget):
    def __init__(self):
        super().__init__()
        self._build_ui()
        self.load_values()

    def _build_ui(self):
        layout = QVBoxLayout(self)
        form = QFormLayout()

        self.company_name = QLineEdit()
        self.whatsapp_number = QLineEdit()
        self.report_time = QLineEdit()
        self.whatsapp_template = QTextEdit()
        self.email_template = QTextEdit()

        form.addRow("Company Name", self.company_name)
        form.addRow("WhatsApp Number", self.whatsapp_number)
        form.addRow("Report Time (HH:MM)", self.report_time)
        form.addRow("WhatsApp Template", self.whatsapp_template)
        form.addRow("Email Template", self.email_template)
        layout.addLayout(form)

        save_btn = QPushButton("Save Settings")
        save_btn.clicked.connect(self.save_values)
        layout.addWidget(save_btn)

    def load_values(self):
        cfg = global_config.get()
        self.company_name.setText(cfg.get("company_name", ""))
        self.whatsapp_number.setText(cfg.get("whatsapp_number", ""))
        self.report_time.setText(cfg.get("report_time", "09:00"))
        self.whatsapp_template.setPlainText(cfg.get("whatsapp_template", ""))
        self.email_template.setPlainText(cfg.get("email_template", ""))

    def save_values(self):
        try:
            global_config.save({
                "company_name": self.company_name.text().strip(),
                "whatsapp_number": self.whatsapp_number.text().strip(),
                "report_time": self.report_time.text().strip(),
                "whatsapp_template": self.whatsapp_template.toPlainText().strip(),
                "email_template": self.email_template.toPlainText().strip(),
            })
            QMessageBox.information(self, "Saved", "Settings updated successfully.")
        except Exception as e:
            QMessageBox.critical(self, "Save Failed", f"Unable to save settings: {e}")
