// controller/roleController.js - Complete Enhanced Version for UI Support
const { validationResult } = require('express-validator');
const db = require('../database/connection');

// Helper function for API responses
const createApiResponse = (success, message, data = null, errors = null) => {
  const response = {
    success,
    message,
    timestamp: new Date().toISOString()
  };
  
  if (data !== null) {
    response.data = data;
  }
  
  if (errors !== null) {
    response.errors = errors;
  }
  
  return response;
};

class RoleController {
  // Get all roles (Enhanced for UI dropdown)
  static async getAllRoles(req, res) {
    try {
      console.log('📋 Getting all roles...');
      
      const [roles] = await db.execute('SELECT * FROM roles ORDER BY name');
      
      // Format for UI dropdown
      const formattedRoles = roles.map(role => ({
        id: role.id,
        name: role.name,
        description: role.description,
        label: role.name, // Clean label for dropdown
        fullLabel: `${role.name} - ${role.description}`, // Detailed label if needed
        value: role.id, // For form value
        created_at: role.created_at,
        updated_at: role.updated_at
      }));
      
      console.log(`✅ Found ${roles.length} roles`);
      res.json(createApiResponse(true, 'Roles retrieved successfully', { 
        roles: formattedRoles 
      }));
    } catch (error) {
      console.error('Get roles error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Create new role
  static async createRole(req, res) {
    try {
      console.log('🆕 Creating new role:', req.body);
      
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { name, description } = req.body;

      // Check if role already exists
      const [existingRoles] = await db.execute('SELECT id FROM roles WHERE name = ?', [name]);
      if (existingRoles.length > 0) {
        return res.status(400).json(createApiResponse(false, 'Role name already exists'));
      }

      const [result] = await db.execute(
        'INSERT INTO roles (name, description) VALUES (?, ?)',
        [name, description]
      );

      // Log activity
      if (global.logActivity) {
        await global.logActivity(req.user.userId, 'create_role', 'role_management', req);
      }

      const responseData = {
        roleId: result.insertId,
        name,
        description,
        label: name,
        fullLabel: `${name} - ${description}`,
        value: result.insertId
      };

      console.log('✅ Role created successfully:', responseData);
      res.status(201).json(createApiResponse(true, 'Role created successfully', responseData));

    } catch (error) {
      console.error('Create role error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Get all modules (Enhanced for UI checkboxes)
  static async getAllModules(req, res) {
    try {
      console.log('🧩 Getting all modules...');
      
      const [modules] = await db.execute('SELECT * FROM modules ORDER BY name');
      
      // Format for UI checkboxes
      const formattedModules = modules.map(module => ({
        id: module.id,
        name: module.name,
        route: module.route,
        description: module.description,
        label: module.name, // Clean label for checkbox
        fullLabel: `${module.name} - ${module.description}`, // Detailed label
        value: module.id, // For form value
        created_at: module.created_at
      }));
      
      console.log(`✅ Found ${modules.length} modules`);
      res.json(createApiResponse(true, 'Modules retrieved successfully', { 
        modules: formattedModules 
      }));
    } catch (error) {
      console.error('Get modules error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Create new module
  static async createModule(req, res) {
    try {
      console.log('🧩 Creating new module:', req.body);
      
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      const { name, route, description } = req.body;

      // Check if module already exists
      const [existingModules] = await db.execute('SELECT id FROM modules WHERE name = ? OR route = ?', [name, route]);
      if (existingModules.length > 0) {
        return res.status(400).json(createApiResponse(false, 'Module name or route already exists'));
      }

      const [result] = await db.execute(
        'INSERT INTO modules (name, route, description) VALUES (?, ?, ?)',
        [name, route, description]
      );

      // Log activity
      if (global.logActivity) {
        await global.logActivity(req.user.userId, 'create_module', 'module_management', req);
      }

      const responseData = {
        moduleId: result.insertId,
        name,
        route,
        description,
        label: name,
        fullLabel: `${name} - ${description}`,
        value: result.insertId
      };

      console.log('✅ Module created successfully:', responseData);
      res.status(201).json(createApiResponse(true, 'Module created successfully', responseData));

    } catch (error) {
      console.error('Create module error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Get role permissions (Only show modules with permissions)
  static async getRolePermissions(req, res) {
    try {
      const { roleId } = req.params;
      
      console.log(`🔒 Getting permissions for role ID: ${roleId}`);

      // Validate role exists
      const [roleCheck] = await db.execute('SELECT name FROM roles WHERE id = ?', [roleId]);
      if (roleCheck.length === 0) {
        return res.status(404).json(createApiResponse(false, 'Role not found'));
      }

      // Show only modules that have permissions
      const [permissions] = await db.execute(`
        SELECT m.id, m.name, m.route, m.description,
               rp.can_view, rp.can_edit, rp.can_delete
        FROM modules m
        INNER JOIN role_permissions rp ON m.id = rp.module_id 
        WHERE rp.role_id = ? AND (rp.can_view = true OR rp.can_edit = true OR rp.can_delete = true)
        ORDER BY m.name
      `, [roleId]);

      console.log(`✅ Found permissions for ${permissions.length} modules`);
      
      const responseData = {
        roleId: parseInt(roleId),
        roleName: roleCheck[0].name,
        permissions: permissions.map(perm => ({
          id: perm.id,
          name: perm.name,
          route: perm.route,
          description: perm.description,
          can_view: Boolean(perm.can_view),
          can_edit: Boolean(perm.can_edit),
          can_delete: Boolean(perm.can_delete)
        }))
      };

      res.json(createApiResponse(true, 'Role permissions retrieved successfully', responseData));

    } catch (error) {
      console.error('Get role permissions error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Get all modules for role permission management
  static async getAllModulesForRole(req, res) {
    try {
      const { roleId } = req.params;
      
      console.log(`🔧 Getting all modules for role permission management: ${roleId}`);

      // Validate role exists
      const [roleCheck] = await db.execute('SELECT name FROM roles WHERE id = ?', [roleId]);
      if (roleCheck.length === 0) {
        return res.status(404).json(createApiResponse(false, 'Role not found'));
      }

      // Get all modules with current permissions for this role
      const [modules] = await db.execute(`
        SELECT m.id, m.name, m.route, m.description,
               COALESCE(rp.can_view, false) as can_view,
               COALESCE(rp.can_edit, false) as can_edit,
               COALESCE(rp.can_delete, false) as can_delete
        FROM modules m
        LEFT JOIN role_permissions rp ON m.id = rp.module_id AND rp.role_id = ?
        ORDER BY m.name
      `, [roleId]);

      const responseData = {
        roleId: parseInt(roleId),
        roleName: roleCheck[0].name,
        modules: modules.map(mod => ({
          id: mod.id,
          name: mod.name,
          route: mod.route,
          description: mod.description,
          label: mod.name,
          fullLabel: `${mod.name} - ${mod.description}`,
          value: mod.id,
          permissions: {
            can_view: Boolean(mod.can_view),
            can_edit: Boolean(mod.can_edit),
            can_delete: Boolean(mod.can_delete)
          }
        }))
      };

      res.json(createApiResponse(true, 'All modules with permissions retrieved successfully', responseData));

    } catch (error) {
      console.error('Get all modules for role error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Update role permissions
  static async updateRolePermissions(req, res) {
    try {
      const { roleId } = req.params;
      
      console.log(`🔧 Updating permissions for role ID: ${roleId}`);
      console.log('📦 Full request body:', req.body);
      
      const { permissions } = req.body;
      
      console.log('🔒 Extracted permissions:', permissions);
      console.log('🔒 Is permissions array?', Array.isArray(permissions));

      // Validate role exists
      const [roleCheck] = await db.execute('SELECT name FROM roles WHERE id = ?', [roleId]);
      if (roleCheck.length === 0) {
        return res.status(404).json(createApiResponse(false, 'Role not found'));
      }

      // Validate permissions array
      if (!Array.isArray(permissions)) {
        console.log('❌ Permissions is not an array');
        return res.status(400).json(createApiResponse(false, `Permissions must be an array, received: ${typeof permissions}`));
      }

      if (permissions.length === 0) {
        console.log('⚠️ Permissions array is empty');
        return res.status(400).json(createApiResponse(false, 'Permissions array cannot be empty'));
      }

      console.log(`✅ Permissions validation passed. Array length: ${permissions.length}`);

      // Start transaction
      await db.query('START TRANSACTION');

      try {
        // Delete existing permissions for this role
        await db.execute('DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
        console.log('🗑️ Existing permissions deleted');

        // Insert new permissions
        let insertedCount = 0;
        for (const perm of permissions) {
          console.log('🔄 Processing permission:', perm);
          
          // Validate permission object
          if (!perm.hasOwnProperty('module_id')) {
            console.log('❌ Permission missing module_id:', perm);
            throw new Error('Each permission must have module_id');
          }

          // Only insert if at least one permission is true
          if (perm.can_view || perm.can_edit || perm.can_delete) {
            await db.execute(`
              INSERT INTO role_permissions (role_id, module_id, can_view, can_edit, can_delete)
              VALUES (?, ?, ?, ?, ?)
            `, [roleId, perm.module_id, perm.can_view || false, perm.can_edit || false, perm.can_delete || false]);
            insertedCount++;
            console.log(`✅ Inserted permission for module ${perm.module_id}`);
          } else {
            console.log(`⏭️ Skipped permission for module ${perm.module_id} (no permissions granted)`);
          }
        }

        await db.query('COMMIT');
        console.log(`✅ ${insertedCount} permissions updated successfully`);

        // Log activity
        if (global.logActivity) {
          await global.logActivity(req.user.userId, 'update_permissions', 'permission_management', req);
        }

        res.json(createApiResponse(true, 'Permissions updated successfully', { 
          roleId: parseInt(roleId),
          roleName: roleCheck[0].name,
          updatedPermissions: insertedCount
        }));

      } catch (error) {
        await db.query('ROLLBACK');
        throw error;
      }

    } catch (error) {
      console.error('❌ Update permissions error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Get role summary (roles with user counts)
  static async getRoleSummary(req, res) {
    try {
      console.log('📊 Getting role summary...');
      
      const [summary] = await db.execute(`
        SELECT r.id, r.name, r.description, r.created_at,
               COUNT(u.id) as user_count,
               COUNT(rp.id) as permission_count
        FROM roles r
        LEFT JOIN users u ON r.id = u.role_id AND u.is_active = true
        LEFT JOIN role_permissions rp ON r.id = rp.role_id
        GROUP BY r.id, r.name, r.description, r.created_at
        ORDER BY r.name
      `);

      const formattedSummary = summary.map(role => ({
        id: role.id,
        name: role.name,
        description: role.description,
        label: role.name,
        fullLabel: `${role.name} - ${role.description}`,
        value: role.id,
        created_at: role.created_at,
        user_count: role.user_count,
        permission_count: role.permission_count
      }));

      console.log(`✅ Role summary generated for ${summary.length} roles`);
      res.json(createApiResponse(true, 'Role summary retrieved successfully', { summary: formattedSummary }));

    } catch (error) {
      console.error('Get role summary error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Delete role (with safety checks)
  static async deleteRole(req, res) {
    try {
      const { roleId } = req.params;
      
      console.log(`🗑️ Attempting to delete role ID: ${roleId}`);

      // Check if role exists
      const [roleCheck] = await db.execute('SELECT name FROM roles WHERE id = ?', [roleId]);
      if (roleCheck.length === 0) {
        return res.status(404).json(createApiResponse(false, 'Role not found'));
      }

      // Prevent deletion of system roles
      const systemRoles = ['superadmin', 'admin'];
      if (systemRoles.includes(roleCheck[0].name)) {
        return res.status(400).json(createApiResponse(false, 'Cannot delete system roles'));
      }

      // Check if role has active users
      const [userCheck] = await db.execute('SELECT COUNT(*) as count FROM users WHERE role_id = ? AND is_active = true', [roleId]);
      if (userCheck[0].count > 0) {
        return res.status(400).json(createApiResponse(false, `Cannot delete role with ${userCheck[0].count} active users`));
      }

      // Delete role (this will cascade delete permissions due to foreign key)
      await db.execute('DELETE FROM roles WHERE id = ?', [roleId]);

      // Log activity
      if (global.logActivity) {
        await global.logActivity(req.user.userId, 'delete_role', 'role_management', req);
      }

      console.log(`✅ Role '${roleCheck[0].name}' deleted successfully`);
      res.json(createApiResponse(true, 'Role deleted successfully'));

    } catch (error) {
      console.error('Delete role error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Update role details (name, description)
  static async updateRole(req, res) {
    try {
      const { roleId } = req.params;
      const { name, description } = req.body;

      console.log(`🔧 Updating role ID: ${roleId}`, { name, description });

      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json(createApiResponse(false, 'Validation failed', null, errors.array()));
      }

      // Check if role exists
      const [roleCheck] = await db.execute('SELECT name FROM roles WHERE id = ?', [roleId]);
      if (roleCheck.length === 0) {
        return res.status(404).json(createApiResponse(false, 'Role not found'));
      }

      // Prevent updating system roles
      const systemRoles = ['superadmin', 'admin'];
      if (systemRoles.includes(roleCheck[0].name)) {
        return res.status(400).json(createApiResponse(false, 'Cannot update system roles'));
      }

      // Check if new name already exists (if name is being changed)
      if (name && name !== roleCheck[0].name) {
        const [existingRoles] = await db.execute('SELECT id FROM roles WHERE name = ? AND id != ?', [name, roleId]);
        if (existingRoles.length > 0) {
          return res.status(400).json(createApiResponse(false, 'Role name already exists'));
        }
      }

      // Update role
      await db.execute(
        'UPDATE roles SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        [name || roleCheck[0].name, description, roleId]
      );

      // Log activity
      if (global.logActivity) {
        await global.logActivity(req.user.userId, 'update_role', 'role_management', req);
      }

      const responseData = {
        roleId: parseInt(roleId),
        name: name || roleCheck[0].name,
        description,
        label: name || roleCheck[0].name,
        fullLabel: `${name || roleCheck[0].name} - ${description}`,
        value: parseInt(roleId)
      };

      console.log('✅ Role updated successfully:', responseData);
      res.json(createApiResponse(true, 'Role updated successfully', responseData));

    } catch (error) {
      console.error('Update role error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }

  // Get role by ID
  static async getRoleById(req, res) {
    try {
      const { roleId } = req.params;

      console.log(`👤 Getting role by ID: ${roleId}`);

      const [roles] = await db.execute(`
        SELECT r.*, 
               COUNT(u.id) as user_count,
               COUNT(rp.id) as permission_count
        FROM roles r
        LEFT JOIN users u ON r.id = u.role_id AND u.is_active = true
        LEFT JOIN role_permissions rp ON r.id = rp.role_id
        WHERE r.id = ?
        GROUP BY r.id, r.name, r.description, r.created_at, r.updated_at
      `, [roleId]);

      if (roles.length === 0) {
        return res.status(404).json(createApiResponse(false, 'Role not found'));
      }

      const role = roles[0];
      const responseData = {
        id: role.id,
        name: role.name,
        description: role.description,
        label: role.name,
        fullLabel: `${role.name} - ${role.description}`,
        value: role.id,
        created_at: role.created_at,
        updated_at: role.updated_at,
        user_count: role.user_count,
        permission_count: role.permission_count
      };

      res.json(createApiResponse(true, 'Role retrieved successfully', responseData));

    } catch (error) {
      console.error('Get role by ID error:', error);
      res.status(500).json(createApiResponse(false, 'Internal server error'));
    }
  }
}

module.exports = RoleController;