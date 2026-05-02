// backend/routes/sr.js
import express from 'express';
import {
  getAllSRs, getSRById, createSR, updateSR,
  completeSR, deleteSR, getDashboardStats, srValidation
} from '../controllers/srController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

router.get('/dashboard/stats', authorize('admin'), getDashboardStats);
router.get('/', getAllSRs);
router.get('/:id', getSRById);
router.post('/', authorize('admin'), srValidation, createSR);
router.put('/:id', updateSR);
router.post('/:id/complete', completeSR);
router.delete('/:id', authorize('admin'), deleteSR);

export default router;
