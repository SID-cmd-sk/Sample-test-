// backend/routes/auth.js
import express from 'express';
import {
  login, logout, getMe, changePassword,
  forgotPassword, resetPassword, loginValidation, registerValidation
} from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { getMicrosoftAuthUrl, exchangeCodeForTokens } from '../utils/microsoftGraph.js';
import User from '../models/User.js';

const router = express.Router();

router.post('/login', loginValidation, login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);
router.put('/change-password', authenticate, changePassword);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password/:token', resetPassword);

// Microsoft OAuth routes (for delegated email permissions)
router.get('/microsoft', authenticate, (req, res) => {
  try {
    const authUrl = getMicrosoftAuthUrl();
    res.json({ success: true, authUrl });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.get('/microsoft/callback', authenticate, async (req, res) => {
  try {
    const { code } = req.query;
    const tokens = await exchangeCodeForTokens(code);
    // Save tokens to user
    await User.findByIdAndUpdate(req.user._id, {
      microsoftTokens: {
        accessToken: tokens.accessToken,
        expiresAt: new Date(Date.now() + 3600 * 1000),
      },
    });
    res.redirect(`${process.env.FRONTEND_URL}/profile?microsoft=connected`);
  } catch (err) {
    res.redirect(`${process.env.FRONTEND_URL}/profile?microsoft=error`);
  }
});

export default router;
