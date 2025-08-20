// controller/userController.js - Enhanced for Single Screen User Creation
const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const db = require('../database/connection');
const { logActivity, createApiResponse, sanitizeUserData, paginate, validatePasswordStrength } = require('../utils/helpers');

class UserController {
  // Get all users (Super Admin only)
  static async getAllUsers(req, res) {
    try {
      console.log('📋 Getting all users...');
      
      const { page = 1, limit = 10, search = '', role = '', status = '' } = req.query;
      const pagination = paginate(page, limit);
      
      let whereConditions = ['1=1']; // Base condition
      let params = [];
      
      // Add search filter
      if (search) {
        whereConditions.push('(u.name LIKE ? OR u.username LIKE ?)');
        params.push(`%${search}%`, `%${search}%`);
      }

      // Add role filter
      if (role) {
        whereConditions.push('r.name = ?');
        params.push(role);
      }

      // Add status filter
      if (status) {
        whereConditions.push('u.is_active = ?');
        params.push(status === 'active' ? 1 : 0);
      }

      const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

      const [users] = await db.execute(`
        SELECT u.id, u.name, u.username, u.is_active, u.created_at,
               r.name as role_name, r.id as role_id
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
        pagination: paginationData,
        filters: { search, role, status }
      };

      console.log(`✅ Retrieved ${users.length} users`);
      res.json(createApiResponse(true, 'Users retrieved successfully', responseData));

    } catch (error) {
      console.error('Get users error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Create new user (Enhanced for single screen with permissions)
  static async createUser(req, res) {
    try {
      console.log('🆕 Creating new user:', req.body);
      
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        console.log('❌ Validation errors:', errors.array());
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { name, username, password, roleName, role_id, permissions } = req.body;

      // Support both roleName (old) and role_id (new) formats
      let finalRoleId = role_id;
      let finalRoleName = roleName;

      if (role_id && !roleName) {
        // Get role name from role_id
        console.log('🔍 Getting role name for ID:', role_id);
        const [roleData] = await db.execute('SELECT name FROM roles WHERE id = ?', [role_id]);
        if (roleData.length === 0) {
          return res.status(400).json(createApiResponse(false, 'Invalid role ID'));
        }
        finalRoleName = roleData[0].name;
        finalRoleId = role_id;
      } else if (roleName && !role_id) {
        // Get role_id from roleName (existing logic)
        console.log('🔍 Looking for role:', roleName);
        const [roles] = await db.execute('SELECT id FROM roles WHERE name = ?', [roleName]);
        if (roles.length === 0) {
          console.log('❌ Invalid role:', roleName);
          return res.status(400).json(createApiResponse(false, 'Invalid role'));
        }
        finalRoleId = roles[0].id;
        finalRoleName = roleName;
      } else if (!role_id && !roleName) {
        return res.status(400).json(createApiResponse(false, 'Role is required'));
      }

      console.log('✅ Final role:', { id: finalRoleId, name: finalRoleName });

      // Validate password strength
      const passwordValidation = validatePasswordStrength(password);
      if (!passwordValidation.isValid) {
        console.log('❌ Password validation failed:', passwordValidation.errors);
        return res.status(400).json(createApiResponse(false, 'Password validation failed', null, passwordValidation.errors));
      }

      // Check if username exists
      const [existingUsers] = await db.execute('SELECT id FROM users WHERE username = ?', [username]);
      if (existingUsers.length > 0) {
        console.log('❌ Username already exists:', username);
        return res.status(400).json(createApiResponse(false, 'Username already exists'));
      }

      // Start transaction for user + permissions
      await db.query('START TRANSACTION');

      try {
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user
        const [result] = await db.execute(
          'INSERT INTO users (name, username, password, role_id) VALUES (?, ?, ?, ?)',
          [name, username, hashedPassword, finalRoleId]
        );

        const userId = result.insertId;
        console.log('✅ User created with ID:', userId);

        // Handle permissions if provided
        const createdPermissions = [];
        if (permissions && Array.isArray(permissions) && permissions.length > 0) {
          console.log('🔒 Adding permissions:', permissions.length);
          
          for (const perm of permissions) {
            // Validate permission object
            if (!perm.hasOwnProperty('module_id')) {
              throw new Error('Each permission must have module_id');
            }

            // Only create permission if at least one permission is true
            if (perm.can_view || perm.can_edit || perm.can_delete) {
              await db.execute(
                'INSERT INTO user_permissions (user_id, module_id, can_view, can_edit, can_delete, created_by) VALUES (?, ?, ?, ?, ?, ?)',
                [userId, perm.module_id, perm.can_view || false, perm.can_edit || false, perm.can_delete || false, req.user.userId]
              );

              // Get module details for response
              const [moduleData] = await db.execute('SELECT name, route, description FROM modules WHERE id = ?', [perm.module_id]);
              if (moduleData.length > 0) {
                createdPermissions.push({
                  module: {
                    id: perm.module_id,
                    name: moduleData[0].name,
                    route: moduleData[0].route,
                    description: moduleData[0].description
                  },
                  access: {
                    can_view: Boolean(perm.can_view),
                    can_edit: Boolean(perm.can_edit),
                    can_delete: Boolean(perm.can_delete)
                  }
                });
              }
            }
          }
          console.log(`✅ Created ${createdPermissions.length} permissions`);
        }

        await db.query('COMMIT');

        // Log activity
        if (global.logActivity) {
          await global.logActivity(req.user.userId, 'create_user', 'user_management', req, {
            created_user_id: userId,
            permissions_count: createdPermissions.length
          });
        }

        // Build response
        const responseData = {
          userId: userId,
          name,
          username,
          role: finalRoleName,
          roleId: finalRoleId
        };

        // Include permissions in response if they were created
        if (createdPermissions.length > 0) {
          responseData.permissions = createdPermissions;
          responseData.permissionSummary = {
            totalPermissions: createdPermissions.length,
            viewableModules: createdPermissions.filter(p => p.access.can_view).length,
            editableModules: createdPermissions.filter(p => p.access.can_edit).length,
            deletableModules: createdPermissions.filter(p => p.access.can_delete).length
          };
        }

        const message = createdPermissions.length > 0 
          ? 'User created with permissions successfully' 
          : 'User created successfully';

        res.status(201).json(createApiResponse(true, message, responseData));

      } catch (error) {
        await db.query('ROLLBACK');
        throw error;
      }

    } catch (error) {
      console.error('❌ Create user error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Get user by ID (Super Admin only)
  static async getUserById(req, res) {
    try {
      const { id } = req.params;
      console.log('👤 Getting user by ID:', id);

      const [users] = await db.execute(`
        SELECT u.id, u.name, u.username, u.is_active, u.created_at,
               r.name as role_name, r.id as role_id, r.description as role_description
        FROM users u
        LEFT JOIN roles r ON u.role_id = r.id
        WHERE u.id = ?
      `, [id]);

      if (users.length === 0) {
        return res.status(404).json(createApiResponse(false, 'User not found'));
      }

      // Get user permissions (updated for user-based permissions)
      const [permissions] = await db.execute(`
        SELECT 
          m.id as module_id,
          m.name as module_name, 
          m.route, 
          m.description,
          up.can_view, 
          up.can_edit, 
          up.can_delete,
          up.created_at as permission_granted_at,
          creator.name as granted_by
        FROM user_permissions up
        JOIN modules m ON up.module_id = m.id
        LEFT JOIN users creator ON up.created_by = creator.id
        WHERE up.user_id = ?
        ORDER BY m.name
      `, [id]);

      const responseData = {
        user: sanitizeUserData(users[0]),
        permissions: permissions.map(perm => ({
          module: {
            id: perm.module_id,
            name: perm.module_name,
            route: perm.route,
            description: perm.description
          },
          access: {
            can_view: Boolean(perm.can_view),
            can_edit: Boolean(perm.can_edit),
            can_delete: Boolean(perm.can_delete)
          },
          granted_at: perm.permission_granted_at,
          granted_by: perm.granted_by
        }))
      };

      res.json(createApiResponse(true, 'User retrieved successfully', responseData));

    } catch (error) {
      console.error('Get user by ID error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Update user profile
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

      if (global.logActivity) {
        await global.logActivity(req.user.userId, 'update_profile', 'user_management', req);
      }

      res.json(createApiResponse(true, 'Profile updated successfully'));

    } catch (error) {
      console.error('Update profile error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Change password
  static async changePassword(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { currentPassword, newPassword } = req.body;

      // Validate new password strength
      const passwordValidation = validatePasswordStrength(newPassword);
      if (!passwordValidation.isValid) {
        return res.status(400).json(createApiResponse(false, 'New password validation failed', null, passwordValidation.errors));
      }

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

      if (global.logActivity) {
        await global.logActivity(req.user.userId, 'change_password', 'user_management', req);
      }

      res.json(createApiResponse(true, 'Password changed successfully'));

    } catch (error) {
      console.error('Change password error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Update user (Super Admin only)
  static async updateUser(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { id } = req.params;
      const { name, is_active, role_id } = req.body;

      // Prevent updating self
      if (parseInt(id) === req.user.userId) {
        return res.status(400).json(createApiResponse(false, 'Cannot update your own account'));
      }

      // Check if user exists
      const [users] = await db.execute('SELECT id FROM users WHERE id = ?', [id]);
      if (users.length === 0) {
        return res.status(404).json(createApiResponse(false, 'User not found'));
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

      if (global.logActivity) {
        await global.logActivity(req.user.userId, 'update_user', 'user_management', req);
      }

      res.json(createApiResponse(true, 'User updated successfully'));

    } catch (error) {
      console.error('Update user error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Delete user (Super Admin only)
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

      // Soft delete by setting is_active to false
      await db.execute('UPDATE users SET is_active = false WHERE id = ?', [id]);

      if (global.logActivity) {
        await global.logActivity(req.user.userId, 'delete_user', 'user_management', req);
      }

      res.json(createApiResponse(true, 'User deleted successfully'));

    } catch (error) {
      console.error('Delete user error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Reset user password (Super Admin only)
  static async resetUserPassword(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { id } = req.params;
      const { newPassword } = req.body;

      // Validate password strength
      const passwordValidation = validatePasswordStrength(newPassword);
      if (!passwordValidation.isValid) {
        return res.status(400).json(createApiResponse(false, 'Password validation failed', null, passwordValidation.errors));
      }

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

      if (global.logActivity) {
        await global.logActivity(req.user.userId, 'reset_user_password', 'user_management', req);
      }

      res.json(createApiResponse(true, 'User password reset successfully'));

    } catch (error) {
      console.error('Reset user password error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Get user statistics (Super Admin only)
  static async getUserStats(req, res) {
    try {
      const [totalUsers] = await db.execute('SELECT COUNT(*) as total FROM users');
      const [activeUsers] = await db.execute('SELECT COUNT(*) as total FROM users WHERE is_active = true');
      const [inactiveUsers] = await db.execute('SELECT COUNT(*) as total FROM users WHERE is_active = false');
      
      const [roleStats] = await db.execute(`
        SELECT r.name as role_name, COUNT(u.id) as user_count
        FROM roles r
        LEFT JOIN users u ON r.id = u.role_id AND u.is_active = true
        GROUP BY r.id, r.name
        ORDER BY user_count DESC
      `);

      const [recentUsers] = await db.execute(`
        SELECT u.name, u.username, u.created_at, r.name as role_name
        FROM users u
        LEFT JOIN roles r ON u.role_id = r.id
        ORDER BY u.created_at DESC
        LIMIT 5
      `);

      const responseData = {
        totals: {
          total: totalUsers[0].total,
          active: activeUsers[0].total,
          inactive: inactiveUsers[0].total
        },
        roleDistribution: roleStats,
        recentUsers: recentUsers.map(user => sanitizeUserData(user))
      };

      res.json(createApiResponse(true, 'User statistics retrieved successfully', responseData));

    } catch (error) {
      console.error('Get user stats error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Get current user profile (for /profile route)
  static async getProfile(req, res) {
    try {
      console.log('👤 Getting profile for user:', req.user?.username);
      
      const [users] = await db.execute(`
        SELECT u.id, u.name, u.username, u.created_at, u.updated_at,
               r.name as role_name, r.description as role_description
        FROM users u
        LEFT JOIN roles r ON u.role_id = r.id
        WHERE u.id = ?
      `, [req.user.userId]);

      if (users.length === 0) {
        return res.status(404).json(createApiResponse(false, 'User not found'));
      }

      // Get user-specific permissions
      const [permissions] = await db.execute(`
        SELECT 
          m.id as module_id,
          m.name as module_name, 
          m.route, 
          m.description as module_description,
          up.can_view, 
          up.can_edit, 
          up.can_delete,
          up.created_at as permission_granted_at,
          creator.name as granted_by
        FROM user_permissions up
        JOIN modules m ON up.module_id = m.id
        LEFT JOIN users creator ON up.created_by = creator.id
        WHERE up.user_id = ?
        ORDER BY m.name
      `, [req.user.userId]);

      console.log('🔒 Profile permissions loaded:', permissions.length);

      const responseData = {
        user: {
          ...users[0],
          role: users[0].role_name
        },
        permissions: permissions.map(perm => ({
          module: {
            id: perm.module_id,
            name: perm.module_name,
            route: perm.route,
            description: perm.module_description
          },
          permissions: {
            can_view: Boolean(perm.can_view),
            can_edit: Boolean(perm.can_edit),
            can_delete: Boolean(perm.can_delete)
          },
          granted_at: perm.permission_granted_at,
          granted_by: perm.granted_by
        })),
        permissionSummary: {
          totalModules: permissions.length,
          viewableModules: permissions.filter(p => p.can_view).length,
          editableModules: permissions.filter(p => p.can_edit).length,
          deletableModules: permissions.filter(p => p.can_delete).length
        }
      };

      res.json(createApiResponse(true, 'Profile retrieved successfully', responseData));

    } catch (error) {
      console.error('❌ Get profile error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }
}

module.exports = UserController;