const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const adminOpsController = require('../controllers/adminOpsController');
const brokerController = require('../controllers/brokerController');
const fundController = require('../controllers/fundController');
const tradeController = require('../controllers/tradeController');
const { requireAuth } = require('../middleware/auth');
const requireAdmin = require('../middleware/adminAuth');
const {
  stockManageValidator,
  adminFundAdjustValidator,
  adminPlaceTradeValidator,
  adminOpenDematValidator,
  brokerManageValidator
} = require('../validators/schemas');

// Protect all admin routes with authentication and admin role verification
router.use(requireAuth, requireAdmin);

router.get('/dashboard', adminController.getDashboardStats);

// User & KYC Management
router.get('/users', adminController.getUsers);
router.patch('/users/:id/status', requireAdmin.requireSuperAdmin, adminController.updateUserStatus);
router.patch('/users/:id/broker', requireAdmin.requireSuperAdmin, adminController.assignClientBroker);
router.post('/users/:id/reset-credentials', requireAdmin.requireSuperAdmin, adminController.adminResetUserCredentials);
router.post('/users/:id/impersonate', adminController.impersonateClient);
router.get('/kyc', adminController.getKycApplications);
router.post('/kyc/register', adminOpenDematValidator, adminController.adminOpenDematRegistration);
router.patch('/kyc/:id/review', requireAdmin.requireSuperAdmin, adminController.reviewKycApplication);
router.get('/kyc/:id/document/:docKey', adminController.getKycDocument);

// Enquiry Management
router.get('/enquiries', adminController.getEnquiries);
router.get('/enquiries/export-csv', adminController.exportEnquiriesCSV);
router.patch('/enquiries/:id/status', adminController.updateEnquiryStatus);
router.post('/enquiries/:id/notes', adminController.addEnquiryNote);

// Stock Management (Super Admin only)
router.post('/stocks/sync-nse', requireAdmin.requireSuperAdmin, adminController.syncNseStocks);
router.post('/stocks', requireAdmin.requireSuperAdmin, stockManageValidator, adminController.createStock);
router.put('/stocks/:id', requireAdmin.requireSuperAdmin, stockManageValidator, adminController.updateStock);
router.delete('/stocks/:id', requireAdmin.requireSuperAdmin, adminController.deleteStock);

// Contact & Logs (Super Admin only)
router.get('/contact-messages', requireAdmin.requireSuperAdmin, adminController.getContactMessages);
router.patch('/contact-messages/:id/status', requireAdmin.requireSuperAdmin, adminController.updateContactMessageStatus);
router.get('/activity-logs', requireAdmin.requireSuperAdmin, adminController.getActivityLogs);

// Client PayIn / Payout & History Management
router.get('/funds', fundController.getAllFundTransactions);
router.get('/funds/payment-config', requireAdmin.requireSuperAdmin, fundController.getAdminPaymentConfig);
router.put('/funds/payment-config', requireAdmin.requireSuperAdmin, fundController.updateAdminPaymentConfig);
router.post('/funds/adjust', requireAdmin.requireSuperAdmin, adminFundAdjustValidator, fundController.adminAdjustClientFunds);
router.patch('/funds/:id/review', requireAdmin.requireSuperAdmin, fundController.reviewFundRequest);

// Admin Client Trades (NSE Equity, NFO F&O, MCX Options & Futures)
router.get('/trades', tradeController.getAllClientTrades);
router.post('/trades', adminPlaceTradeValidator, tradeController.adminPlaceTrade);
router.patch('/trades/:id/close', tradeController.adminCloseTrade);
router.patch('/trades/:id/ltp', tradeController.adminUpdateTradeLtp);
router.patch('/trades/:id/convert', tradeController.adminConvertPositionType);

// Admin Operations Hub (Super Admin only)
router.get('/operations', requireAdmin.requireSuperAdmin, adminOpsController.getOperationsItems);
router.post('/operations', requireAdmin.requireSuperAdmin, adminOpsController.createOperationsItem);
router.patch('/operations/:id/status', requireAdmin.requireSuperAdmin, adminOpsController.updateOperationsItemStatus);
router.delete('/operations/:id', requireAdmin.requireSuperAdmin, adminOpsController.deleteOperationsItem);

// Broker Reference Management (Super Admin only)
router.get('/brokers', requireAdmin.requireSuperAdmin, brokerController.getAllBrokers);
router.post('/brokers', requireAdmin.requireSuperAdmin, brokerManageValidator, brokerController.createBroker);
router.put('/brokers/:id', requireAdmin.requireSuperAdmin, brokerManageValidator, brokerController.updateBroker);
router.patch('/brokers/:id/toggle', requireAdmin.requireSuperAdmin, brokerController.toggleBrokerStatus);
router.delete('/brokers/:id', requireAdmin.requireSuperAdmin, brokerController.deleteBroker);

module.exports = router;
