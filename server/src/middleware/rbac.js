// Role-Based Access Control middleware (FR-03).
export function requireRole(...allowed) {
  const roles = allowed.flat();
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Authentication required' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this action' });
    }
    return next();
  };
}

export default requireRole;
