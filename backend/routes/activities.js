// backend/routes/activities.js
import express from 'express';
import {
  getActivities, createActivity, updateActivity,
  deleteActivity, sendDailyReport, getDailyReportPreview,
  activityValidation
} from '../controllers/activityController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();
router.use(authenticate);

router.get('/daily-preview', getDailyReportPreview);
router.post('/send-daily-report', sendDailyReport);
router.get('/', getActivities);
router.post('/', activityValidation, createActivity);
router.put('/:id', updateActivity);
router.delete('/:id', deleteActivity);

export default router;
