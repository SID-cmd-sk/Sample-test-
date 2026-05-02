// backend/routes/export.js
import express from 'express';
import { exportSRs, exportActivities, exportDailyReport } from '../controllers/exportController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate, authorize('admin'));

router.get('/srs', exportSRs);
router.get('/activities', exportActivities);
router.get('/daily', exportDailyReport);

export default router;
