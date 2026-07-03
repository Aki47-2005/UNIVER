import { Router } from 'express';
import authRoutes from './authRoutes.js';
import userRoutes from './userRoutes.js';
import vendorRoutes from './vendorRoutes.js';
import purchaseRequestRoutes from './purchaseRequestRoutes.js';
import reportRoutes from './reportRoutes.js';
import chainRoutes from './chainRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';

const router = Router();

router.get('/health', (req, res) => res.json({ status: 'ok', service: 'NAVISION API' }));
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/vendors', vendorRoutes);
router.use('/purchase-requests', purchaseRequestRoutes);
router.use('/reports', reportRoutes);
router.use('/chain-config', chainRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;
