// backend/routes/users.js
import express from 'express';
import {
  getAllUsers, getTechnicians, getUserById,
  createUser, updateUser, deleteUser, getUserStats,
  createUserValidation
} from '../controllers/userController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('admin'), getAllUsers);
router.get('/technicians', getTechnicians); // All authenticated users can list technicians
router.get('/:id', getUserById);
router.get('/:id/stats', getUserStats);
router.post('/', authorize('admin'), createUserValidation, createUser);
router.put('/:id', updateUser);
router.delete('/:id', authorize('admin'), deleteUser);

export default router;
