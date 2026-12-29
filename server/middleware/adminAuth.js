/**
 * Admin & Broker Panel Role Verification Middleware
 * Requires preceding requireAuth middleware
 */
const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }

  const userRoles = req.user.roles || [];
  if (!userRoles.includes('ADMIN') && !userRoles.includes('BROKER')) {
    return res.status(403).json({
      success: false,
      message: 'Access Denied: Administrative or Broker authority required to access this resource.'
    });
  }

  next();
};

/**
 * Super Admin Only Verification Middleware (blocks BROKER role)
 */
const requireSuperAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }

  const userRoles = req.user.roles || [];
  if (!userRoles.includes('ADMIN')) {
    return res.status(403).json({
      success: false,
      message: 'Access Denied: Super Admin privileges are required for this action.'
    });
  }

  next();
};

requireAdmin.requireSuperAdmin = requireSuperAdmin;
module.exports = requireAdmin;
