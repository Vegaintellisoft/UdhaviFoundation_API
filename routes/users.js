// routes/users.js - Updated with controller integration
const express = require('express');
const { body } = require('express-validator');
const router = express.Router();

const UserController = require('../controllers/userController');
const authMiddleware = require('../middleware/auth');
const { permissionMiddleware } = require('../middleware/permissions');

// Validation rules
const createUserValidation = [
  body('name').notEmpty().withMessage('Name is required'),
  body('username').notEmpty().withMessage('Username is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('roleName').notEmpty().withMessage('Role is required')
];

const updateProfileValidation = [
  body('name').notEmpty().withMessage('Name is required')
];

const changePasswordValidation = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
];

const updateUserValidation = [
  body('name').notEmpty().withMessage('Name is required'),
  body('is_active').isBoolean().withMessage('Active status must be boolean')
];

// User profile routes
router.get('/profile', authMiddleware, UserController.getProfile);
router.put('/profile', authMiddleware, updateProfileValidation, UserController.updateProfile);
router.put('/change-password', authMiddleware, changePasswordValidation, UserController.changePassword);

// Admin routes for user management
router.get('/', authMiddleware, permissionMiddleware(['superadmin']), UserController.getAllUsers);
router.post('/', authMiddleware, permissionMiddleware(['superadmin']), createUserValidation, UserController.createUser);
router.put('/:id', authMiddleware, permissionMiddleware(['superadmin']), updateUserValidation, UserController.updateUser);
router.delete('/:id', authMiddleware, permissionMiddleware(['superadmin']), UserController.deleteUser);

module.exports = router;

// controllers/userController.js - Updated to match your existing functionality
const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const db = require('../database/connection');
const { logActivity, createApiResponse, sanitizeUserData, paginate } = require('../utils/helpers');

class UserController {
  // Get user profile (matches your existing /profile route)
  static async getProfile(req, res) {
    try {
      const [users] = await db.execute(`
        SELECT u.id, u.name, u.username, u.created_at,
               r.name as role_name, r.description as role_description
        FROM users u
        LEFT JOIN roles r ON u.role_id = r.id
        WHERE u.id = ?
      `, [req.user.userId]);

      if (users.length === 0) {
        return res.status(404).json(createApiResponse(false, 'User not found'));
      }

      // Get user permissions
      const [permissions] = await db.execute(`
        SELECT m.name as module_name, m.route, rp.can_view, rp.can_edit, rp.can_delete
        FROM role_permissions rp
        JOIN modules m ON rp.module_id = m.id
        WHERE rp.role_id = ?
      `, [req.user.roleId]);

      const responseData = {
        user: users[0],
        permissions
      };

      res.json(createApiResponse(true, 'Profile retrieved successfully', responseData));

    } catch (error) {
      console.error('Get profile error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Update user profile (matches your existing PUT /profile route)
  static async updateProfile(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { name } = req.body;

      await db.execute(
        'UPDATE users SET name = ? WHERE id = ?',
        [name, req.user.userId]
      );

      await logActivity(req.user.userId, 'update_profile', 'user_management', req);

      res.json(createApiResponse(true, 'Profile updated successfully'));

    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Change password (matches your existing PUT /change-password route)
  static async changePassword(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { currentPassword, newPassword } = req.body;

      // Get current password hash
      const [users] = await db.execute('SELECT password FROM users WHERE id = ?', [req.user.userId]);
      
      if (users.length === 0) {
        return res.status(404).json(createApiResponse(false, 'User not found'));
      }

      const isValidPassword = await bcrypt.compare(currentPassword, users[0].password);
      
      if (!isValidPassword) {
        return res.status(400).json(createApiResponse(false, 'Current password is incorrect'));
      }

      const hashedNewPassword = await bcrypt.hash(newPassword, 12);

      await db.execute(
        'UPDATE users SET password = ? WHERE id = ?',
        [hashedNewPassword, req.user.userId]
      );

      await logActivity(req.user.userId, 'change_password', 'user_management', req);

      res.json(createApiResponse(true, 'Password changed successfully'));

    } catch (error) {
      console.error('Change password error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Get all users (Super Admin only) - Enhanced with pagination and search
  static async getAllUsers(req, res) {
    try {
      const { page = 1, limit = 10, search = '' } = req.query;
      const pagination = paginate(page, limit);
      
      let whereClause = 'WHERE 1=1';
      let params = [];
      
      if (search) {
        whereClause += ' AND (u.name LIKE ? OR u.username LIKE ?)';
        params = [`%${search}%`, `%${search}%`];
      }

      const [users] = await db.execute(`
        SELECT u.id, u.name, u.username, u.is_active, u.created_at,
               r.name as role_name
        FROM users u
        LEFT JOIN roles r ON u.role_id = r.id
        ${whereClause}
        ORDER BY u.created_at DESC
        LIMIT ? OFFSET ?
      `, [...params, pagination.pageSize, pagination.offset]);

      // Get total count
      const [countResult] = await db.execute(`
        SELECT COUNT(*) as total 
        FROM users u 
        LEFT JOIN roles r ON u.role_id = r.id 
        ${whereClause}
      `, params);

      const total = countResult[0].total;
      const paginationData = paginate(page, limit, total);

      const responseData = {
        users: users.map(user => sanitizeUserData(user)),
        pagination: paginationData
      };

      res.json(createApiResponse(true, 'Users retrieved successfully', responseData));

    } catch (error) {
      console.error('Get users error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Create new user (Super Admin only)
  static async createUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { name, username, password, roleName } = req.body;

      // Check if username exists
      const [existingUsers] = await db.execute('SELECT id FROM users WHERE username = ?', [username]);
      if (existingUsers.length > 0) {
        return res.status(400).json(createApiResponse(false, 'Username already exists'));
      }

      // Get role ID
      const [roles] = await db.execute('SELECT id FROM roles WHERE name = ?', [roleName]);
      if (roles.length === 0) {
        return res.status(400).json(createApiResponse(false, 'Invalid role'));
      }

      const roleId = roles[0].id;
      const hashedPassword = await bcrypt.hash(password, 12);

      // Create user
      const [result] = await db.execute(
        'INSERT INTO users (name, username, password, role_id) VALUES (?, ?, ?, ?)',
        [name, username, hashedPassword, roleId]
      );

      await logActivity(req.user.userId, 'create_user', 'user_management', req);

      const responseData = {
        userId: result.insertId,
        name,
        username,
        role: roleName
      };

      res.status(201).json(createApiResponse(true, 'User created successfully', responseData));

    } catch (error) {
      console.error('Create user error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Update user (Super Admin only) - Fixed to match your existing logic
  static async updateUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { id } = req.params;
      const { name, is_active, role_id } = req.body;

      // Check if user exists
      const [users] = await db.execute('SELECT id FROM users WHERE id = ?', [id]);
      if (users.length === 0) {
        return res.status(404).json(createApiResponse(false, 'User not found'));
      }

      // Prevent updating self
      if (parseInt(id) === req.user.userId) {
        return res.status(400).json(createApiResponse(false, 'Cannot update your own account'));
      }

      let query = 'UPDATE users SET name = ?, is_active = ?';
      let params = [name, is_active];

      if (role_id) {
        query += ', role_id = ?';
        params.push(role_id);
      }

      query += ' WHERE id = ?';
      params.push(id);

      await db.execute(query, params);

      await logActivity(req.user.userId, 'update_user', 'user_management', req);

      res.json(createApiResponse(true, 'User updated successfully'));

    } catch (error) {
      console.error('Update user error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Delete user (Super Admin only) - Soft delete as in your original code
  static async deleteUser(req, res) {
    try {
      const { id } = req.params;

      // Prevent deleting self
      if (parseInt(id) === req.user.userId) {
        return res.status(400).json(createApiResponse(false, 'Cannot delete your own account'));
      }

      // Check if user exists
      const [users] = await db.execute('SELECT id FROM users WHERE id = ?', [id]);
      if (users.length === 0) {
        return res.status(404).json(createApiResponse(false, 'User not found'));
      }

      // Soft delete by setting is_active to false (as in your original code)
      await db.execute('UPDATE users SET is_active = false WHERE id = ?', [id]);

      await logActivity(req.user.userId, 'delete_user', 'user_management', req);

      res.json(createApiResponse(true, 'User deleted successfully'));

    } catch (error) {
      console.error('Delete user error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Additional method: Get user by ID (for admin purposes)
  static async getUserById(req, res) {
    try {
      const { id } = req.params;

      const [users] = await db.execute(`
        SELECT u.id, u.name, u.username, u.is_active, u.created_at,
               r.name as role_name, r.id as role_id
        FROM users u
        LEFT JOIN roles r ON u.role_id = r.id
        WHERE u.id = ?
      `, [id]);

      if (users.length === 0) {
        return res.status(404).json(createApiResponse(false, 'User not found'));
      }

      const responseData = {
        user: sanitizeUserData(users[0])
      };

      res.json(createApiResponse(true, 'User retrieved successfully', responseData));

    } catch (error) {
      console.error('Get user by ID error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Additional method: Reset user password (Super Admin only)
  static async resetUserPassword(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { id } = req.params;
      const { newPassword } = req.body;

      // Check if user exists
      const [users] = await db.execute('SELECT id, username FROM users WHERE id = ?', [id]);
      if (users.length === 0) {
        return res.status(404).json(createApiResponse(false, 'User not found'));
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);

      await db.execute(
        'UPDATE users SET password = ? WHERE id = ?',
        [hashedPassword, id]
      );

      await logActivity(req.user.userId, 'reset_user_password', 'user_management', req);

      res.json(createApiResponse(true, 'User password reset successfully'));

    } catch (error) {
      console.error('Reset user password error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }
}

module.exports = UserController;

// Additional route for getting user by ID and password reset
// Add these to your routes/users.js file:

// Get user by ID (Super Admin only)
// router.get('/:id', authMiddleware, permissionMiddleware(['superadmin']), UserController.getUserById);

// Reset user password (Super Admin only)
// router.put('/:id/reset-password', authMiddleware, permissionMiddleware(['superadmin']), [
//   body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
// ], UserController.resetUserPassword);