// backend/routes/whatsapp.js
import express from 'express';
import { getWhatsAppStatus, getQRCode } from '../utils/whatsappBot.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate, authorize('admin'));

// GET /api/whatsapp/status
router.get('/status', (req, res) => {
  const status = getWhatsAppStatus();
  res.json({ success: true, ...status });
});

// GET /api/whatsapp/qr - Get QR code for frontend display
router.get('/qr', (req, res) => {
  const qr = getQRCode();
  if (!qr) {
    return res.json({ success: true, qr: null, message: 'No QR code (already authenticated or not initialized)' });
  }
  res.json({ success: true, qr });
});

export default router;
