// server.js - Complete Updated Version with User-Based Permissions
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();

// Core Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Database & Middlewares
const db = require('./database/connection');
const authMiddleware = require('./middleware/auth');
const { permissionMiddleware, userModulePermissionMiddleware } = require('./middleware/permissions');

// Helper functions
const getClientIP = (req) => {
  return req.headers['x-forwarded-for'] ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    (req.connection.socket ? req.connection.socket.remoteAddress : null);
};

// Activity Logging with Enhanced User Permission Tracking
const logActivity = async (userId, action, module = null, req = null, additionalData = null) => {
  try {
    const ipAddress = req ? getClientIP(req) : null;
    const userAgent = req ? req.headers['user-agent'] : null;

    let query = 'INSERT INTO activity_logs (user_id, action, module, ip_address, user_agent';
    let values = [userId, action, module, ipAddress, userAgent];

    // Add additional data for permission tracking
    if (additionalData) {
      query += ', target_user_id, permission_details';
      values.push(additionalData.target_user_id || null, JSON.stringify(additionalData));
    }

    if (action === 'login') {
      query += ', login_time) VALUES (?, ?, ?, ?, ?, ' + (additionalData ? '?, ?, ' : '') + 'NOW())';
    } else if (action === 'logout') {
      query += ', logout_time) VALUES (?, ?, ?, ?, ?, ' + (additionalData ? '?, ?, ' : '') + 'NOW())';
    } else {
      query += ') VALUES (?, ?, ?, ?, ?' + (additionalData ? ', ?, ?' : '') + ')';
    }

    await db.execute(query, values);
  } catch (error) {
    //console.error('Error logging activity:', error);
  }
};

// Make logActivity globally available
global.logActivity = logActivity;

// === Load Controllers Safely ===
const loadModule = (path, name) => {
  try {
    const mod = require(path);
    //console.log(`✅ ${name} loaded successfully`);
    return mod;
  } catch (err) {
    //console.error(`❌ Failed to load ${name}:`, err.message);
    return null;
  }
};

// Load controllers
const authController = loadModule('./controller/authController', 'Auth Controller');
const userController = loadModule('./controller/userController', 'User Controller');
const roleController = loadModule('./controller/roleController', 'Role Controller');
const userPermissionsController = loadModule('./controller/userPermissionsController', 'User Permissions Controller');
const dropdownController = loadModule('./controller/dropdown_controller', 'Dropdown Controller');
const registrationController = loadModule('./controller/registration_controller', 'Registration Controller');

// Load utilities
const uploadUtil = loadModule('./utils/uploadUtil', 'Upload Utilities');
const helpers = loadModule('./utils/helpers', 'Helper Utilities');

// Upload configurations
const uploadConfigs = uploadUtil?.uploadConfigs || {};
const handleUploadError = uploadUtil?.handleUploadError;

// Upload middleware helper
const getUploadMiddleware = (configName) =>
  uploadConfigs[configName] && handleUploadError
    ? [uploadConfigs[configName], handleUploadError]
    : [];

// === Basic Routes ===
app.get('/', (req, res) => {
  res.json({
    message: 'Udhavi Foundation API',
    version: '3.0.0',
    status: 'Running',
    timestamp: new Date().toISOString(),
    features: [
      'Authentication & Authorization',
      'User-Based Access Control', // Updated
      'User Management',
      'Module Management',
      'User Permissions Management', // New
      'Activity Logging',
      'Registration System'
    ],
    endpoints: {
      health: '/health',
      auth: '/api/auth/*',
      users: '/api/users/*',
      roles: '/api/roles/*',
      modules: '/api/modules/*',
      userPermissions: '/api/users/:id/permissions', // New
      dropdown: '/api/dropdown/*',
      registration: '/api/registration/*',
      dashboards: '/api/*/dashboard'
    }
  });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    version: '3.0.0',
    database: 'Connected',
    environment: process.env.NODE_ENV || 'development',
    uptime: process.uptime(),
    features: {
      authentication: authController ? 'Available' : 'Not Available',
      userManagement: userController ? 'Available' : 'Not Available',
      roleManagement: roleController ? 'Available' : 'Not Available',
      userPermissions: userPermissionsController ? 'Available' : 'Not Available', // New
      dropdowns: dropdownController ? 'Available' : 'Not Available',
      registration: registrationController ? 'Available' : 'Not Available'
    }
  });
});

// === Authentication Routes ===
if (authController) {
  const { body } = require('express-validator');
  
  // Login validation
  const loginValidation = [
    body('username').notEmpty().withMessage('Username is required'),
    body('password').notEmpty().withMessage('Password is required')
  ];

  app.post('/api/auth/login', loginValidation, authController.login);
  app.post('/api/auth/logout', authMiddleware, authController.logout);
  app.get('/api/auth/profile', authMiddleware, authController.getProfile);
  app.post('/api/auth/verify-token', authMiddleware, authController.verifyToken);
  app.post('/api/auth/refresh-token', authMiddleware, authController.refreshToken);
  
  //console.log('✅ Auth routes registered');
} else {
  //console.warn('⚠️  Auth routes skipped - controller not found');
}

// === User Management Routes ===
// Replace this section in your server.js - Updated User Management Routes

// === User Management Routes (Updated for role_id) ===
if (userController) {
  const { body } = require('express-validator');
  
// REPLACE this validation in your server.js:
const createUserValidation = [
  body('name').notEmpty().withMessage('Name is required'),
  body('username').notEmpty().withMessage('Username is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role_id').isInt({ min: 1 }).withMessage('Role ID is required and must be a valid integer'),
  
  // Optional permissions array
  body('permissions').optional().isArray().withMessage('Permissions must be an array'),
  body('permissions.*.module_id').optional().isInt().withMessage('Module ID must be an integer'),
  body('permissions.*.can_view').optional().isBoolean().withMessage('can_view must be boolean'),
  body('permissions.*.can_edit').optional().isBoolean().withMessage('can_edit must be boolean'),
  body('permissions.*.can_delete').optional().isBoolean().withMessage('can_delete must be boolean')
];

  const updateProfileValidation = [
    body('name').notEmpty().withMessage('Name is required')
  ];

  const changePasswordValidation = [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
  ];

  const resetPasswordValidation = [
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
  ];

  // User routes
  app.get('/api/users', authMiddleware, permissionMiddleware(['superadmin']), userController.getAllUsers);
  
  // Enhanced user creation route (now accepts role_id)
  app.post('/api/users', authMiddleware, permissionMiddleware(['superadmin']), createUserValidation, userController.createUser);
  
  app.get('/api/users/profile', authMiddleware, userController.getProfile);
  app.get('/api/users/stats', authMiddleware, permissionMiddleware(['superadmin']), userController.getUserStats);
  app.get('/api/users/:id', authMiddleware, permissionMiddleware(['superadmin']), userController.getUserById);
  app.put('/api/users/profile', authMiddleware, updateProfileValidation, userController.updateProfile);
  app.put('/api/users/change-password', authMiddleware, changePasswordValidation, userController.changePassword);
  app.put('/api/users/:id', authMiddleware, permissionMiddleware(['superadmin']), userController.updateUser);
  app.put('/api/users/:id/reset-password', authMiddleware, permissionMiddleware(['superadmin']), resetPasswordValidation, userController.resetUserPassword);
  app.delete('/api/users/:id', authMiddleware, permissionMiddleware(['superadmin']), userController.deleteUser);
  
  //console.log('✅ User routes registered (accepts role_id)');
} else {
  //console.warn('⚠️  User routes skipped - controller not found');
}

// === User Permissions Management Routes (NEW) ===
if (userPermissionsController) {
  const { body } = require('express-validator');
  
  // Validation for permission updates
  const updatePermissionsValidation = [
    body('permissions').isArray().withMessage('Permissions must be an array'),
    body('permissions.*.module_id').isInt().withMessage('Module ID must be an integer'),
    body('permissions.*.can_view').optional().isBoolean().withMessage('can_view must be boolean'),
    body('permissions.*.can_edit').optional().isBoolean().withMessage('can_edit must be boolean'),
    body('permissions.*.can_delete').optional().isBoolean().withMessage('can_delete must be boolean')
  ];

  const copyPermissionsValidation = [
    body('fromUserId').isInt().withMessage('From User ID must be an integer'),
    body('toUserId').isInt().withMessage('To User ID must be an integer')
  ];

  // User permissions routes
  app.get('/api/users/:userId/permissions', 
    authMiddleware, 
    permissionMiddleware(['superadmin', 'admin']), 
    userPermissionsController.getUserPermissions
  );
  
  app.put('/api/users/:userId/permissions', 
    authMiddleware, 
    permissionMiddleware(['superadmin']), 
    updatePermissionsValidation, 
    userPermissionsController.updateUserPermissions
  );
  
  app.get('/api/users/:userId/available-modules', 
    authMiddleware, 
    permissionMiddleware(['superadmin', 'admin']), 
    userPermissionsController.getAvailableModules
  );
  
  app.post('/api/permissions/copy', 
    authMiddleware, 
    permissionMiddleware(['superadmin']), 
    copyPermissionsValidation, 
    userPermissionsController.copyUserPermissions
  );
  
  app.get('/api/permissions/summary', 
    authMiddleware, 
    permissionMiddleware(['superadmin', 'admin']), 
    userPermissionsController.getPermissionsSummary
  );

  //console.log('✅ User permissions routes registered');
} else {
  //console.warn('⚠️  User permissions routes skipped - controller not found');
}

// === Role & Module Management Routes ===
if (roleController) {
  const { body } = require('express-validator');
  
  // Validation rules
  const createRoleValidation = [
    body('name').notEmpty().withMessage('Role name is required'),
    body('description').optional()
  ];

  const createModuleValidation = [
    body('name').notEmpty().withMessage('Module name is required'),
    body('route').notEmpty().withMessage('Route is required'),
    body('description').optional()
  ];

  // Role management routes
  app.get('/api/roles', authMiddleware, permissionMiddleware(['superadmin']), roleController.getAllRoles);
  app.post('/api/roles', authMiddleware, permissionMiddleware(['superadmin']), createRoleValidation, roleController.createRole);
  app.get('/api/roles/summary', authMiddleware, permissionMiddleware(['superadmin']), roleController.getRoleSummary);
  app.get('/api/roles/:roleId/permissions', authMiddleware, permissionMiddleware(['superadmin']), roleController.getRolePermissions);
  app.get('/api/roles/:roleId/modules', authMiddleware, permissionMiddleware(['superadmin']), roleController.getAllModulesForRole);
  app.put('/api/roles/:roleId/permissions', authMiddleware, permissionMiddleware(['superadmin']), roleController.updateRolePermissions);
  app.delete('/api/roles/:roleId', authMiddleware, permissionMiddleware(['superadmin']), roleController.deleteRole);

  // Module management routes
  app.get('/api/modules', authMiddleware, permissionMiddleware(['superadmin']), roleController.getAllModules);
  app.post('/api/modules', authMiddleware, permissionMiddleware(['superadmin']), createModuleValidation, roleController.createModule);

  //console.log('✅ Role & Module management routes registered');
} else {
  //console.warn('⚠️  Role management routes skipped - controller not found');
}

// === Dropdown Routes ===
if (dropdownController) {
  const registerDropdownRoutes = (prefix = '/api/dropdown') => {
    const routes = {
      '/all': 'getAllDropdownData',
      '/preferred-locations': 'getPreferredLocations',
      '/states': 'getAllStates',
      '/cities/:stateId': 'getCitiesByState',
      '/districts/:stateId': 'getDistrictsByState',
      '/service-types': 'getServiceTypes',
      '/work-types': 'getWorkTypes',
      '/genders': 'getGenders',
      '/nationalities': 'getNationalities',
      '/id-proof-types': 'getIdProofTypes',
      '/available-days': 'getAvailableDays',
      '/time-slots': 'getTimeSlots',
      '/relationship-types': 'getRelationshipTypes',
    };

    Object.entries(routes).forEach(([route, handler]) => {
      if (typeof dropdownController[handler] === 'function') {
        app.get(`${prefix}${route}`, dropdownController[handler]);
      } else {
        //console.warn(`⚠️  Skipped ${prefix}${route} - missing method: ${handler}`);
      }
    });

   // //console.log(`✅ Dropdown routes registered at ${ prefix}`);
  };

  registerDropdownRoutes('/api/dropdown');
  registerDropdownRoutes('/api/registration/dropdowns');
} else {
//  //console.warn('⚠️  Dropdown routes skipped - controller not found');
}

// === Registration Routes ===

if (registrationController) {

//  //console.log('🔍 Registration Controller Methods:', Object.getOwnPropertyNames(registrationController));
  
  // Method mapping object - fixing the handler name mapping
  const methodMapping = {
    'initialize': 'initializeRegistration',
    'status': 'getRegistrationStatus', 
    'complete': 'getCompleteRegistration',
    'stepdata': 'getStepData',
    'step1': 'savePersonalInfo',
    'step2': 'saveContactAddress', 
    'step3': 'saveServiceInfo',
    'step4': 'saveBackgroundCheck',
    'step5': 'saveDocumentUploads',
    'step6': 'saveAccountInfo'
  };

  const routes = {
    'initialize': { method: 'post' },
    'status/:sessionToken': { method: 'get' },
    'complete/:sessionToken': { method: 'get' },
    'step-data/:sessionToken/:step': { method: 'get' },
    'step1/:sessionToken': { method: 'post', upload: 'multipleDocuments' },
    'step2/:sessionToken': { method: 'post' },
    'step3/:sessionToken': { method: 'post', upload: 'serviceImage' },
    'step4/:sessionToken': { method: 'post', upload: 'policeVerification' },
    'step5/:sessionToken': { method: 'post', upload: 'multipleDocuments' },
    'step6/:sessionToken': { method: 'post', upload: 'bankDocument' },
  };

  Object.entries(routes).forEach(([pathSuffix, { method, upload }]) => {
    // Fixed handler name logic
    let handlerName;
    if (pathSuffix.includes('/')) {
      // For routes with parameters like 'step1/:sessionToken'
      handlerName = pathSuffix.split('/')[0].replace(/[:\-]/g, '');
    } else {
      // For simple routes like 'initialize'
      handlerName = pathSuffix;
    }
    
    // Map to actual method name
    const actualMethodName = methodMapping[handlerName] || handlerName;
    
    const routePath = `/api/registration/${pathSuffix}`;
    const handler = registrationController[actualMethodName];

    //console.log(`🔍 Mapping ${pathSuffix} -> ${handlerName} -> ${actualMethodName}`);
    //console.log(`🔍 Handler found: ${typeof handler === 'function'}`);

    if (typeof handler === 'function') {
      const middlewares = upload ? getUploadMiddleware(upload) : [];
      app[method](routePath, ...middlewares, handler);
      //console.log(`✅ Registered: ${method.toUpperCase()} ${routePath}`);
    } else {
      //console.warn(`⚠️  Skipped ${routePath} - missing controller method: ${actualMethodName}`);
    }
  });

  //console.log('✅ Registration routes auto-registered');
} else {
  //console.warn('⚠️  Registration routes skipped - controller not found');
}

// === Module Dashboard Routes (Updated with User-Based Permissions) ===

// Super Admin Dashboard (unchanged - still role-based)
app.get('/api/superadmin/dashboard', authMiddleware, permissionMiddleware(['superadmin']), async (req, res) => {
  try {
    // Get dashboard statistics including user permissions data
    const [userCount] = await db.execute('SELECT COUNT(*) as total FROM users WHERE is_active = true');
    const [roleCount] = await db.execute('SELECT COUNT(*) as total FROM roles');
    const [moduleCount] = await db.execute('SELECT COUNT(*) as total FROM modules');
    const [permissionCount] = await db.execute('SELECT COUNT(*) as total FROM user_permissions');
    const [recentActivity] = await db.execute(`
      SELECT al.action, al.module, al.created_at, u.name as user_name, al.target_user_id
      FROM activity_logs al 
      JOIN users u ON al.user_id = u.id 
      ORDER BY al.created_at DESC 
      LIMIT 10
    `);

    const dashboardData = {
      message: 'Super Admin Dashboard',
      user: req.user,
      statistics: {
        totalUsers: userCount[0].total,
        totalRoles: roleCount[0].total,
        totalModules: moduleCount[0].total,
        totalUserPermissions: permissionCount[0].total,
        recentActivities: recentActivity.length
      },
      recentActivity,
      timestamp: new Date().toISOString()
    };

    res.json({
      success: true,
      message: 'Dashboard data retrieved successfully',
      data: dashboardData,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    //console.error('Dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load dashboard',
      timestamp: new Date().toISOString()
    });
  }
});

// Admin Dashboard (still role-based for now)
app.get('/api/admin/dashboard', authMiddleware, permissionMiddleware(['superadmin', 'admin']), (req, res) => {
  res.json({
    success: true,
    message: 'Admin Dashboard',
    data: {
      user: req.user,
      availableModules: ['CRM', 'HR', 'Finance'],
      timestamp: new Date().toISOString()
    }
  });
});

// Updated Module Dashboards with User-Based Permissions
app.get('/api/crm/dashboard', 
  authMiddleware, 
  userModulePermissionMiddleware('CRM', 'can_view'),
  (req, res) => {
    res.json({
      success: true,
      message: 'CRM Dashboard',
      data: {
        user: req.user,
        module: 'CRM',
        features: ['Customer Management', 'Lead Tracking', 'Sales Reports'],
        userPermissions: req.modulePermissions,
        accessLevel: {
          canView: req.modulePermissions?.can_view || false,
          canEdit: req.modulePermissions?.can_edit || false,
          canDelete: req.modulePermissions?.can_delete || false
        },
        timestamp: new Date().toISOString()
      }
    });
  }
);

app.get('/api/hr/dashboard', 
  authMiddleware, 
  userModulePermissionMiddleware('HR', 'can_view'),
  (req, res) => {
    res.json({
      success: true,
      message: 'HR Dashboard',
      data: {
        user: req.user,
        module: 'HR',
        features: ['Employee Management', 'Payroll', 'Performance Reviews'],
        userPermissions: req.modulePermissions,
        accessLevel: {
          canView: req.modulePermissions?.can_view || false,
          canEdit: req.modulePermissions?.can_edit || false,
          canDelete: req.modulePermissions?.can_delete || false
        },
        timestamp: new Date().toISOString()
      }
    });
  }
);

app.get('/api/finance/dashboard', 
  authMiddleware, 
  userModulePermissionMiddleware('Finance', 'can_view'),
  (req, res) => {
    res.json({
      success: true,
      message: 'Finance Dashboard',
      data: {
        user: req.user,
        module: 'Finance',
        features: ['Budget Management', 'Expense Tracking', 'Financial Reports'],
        userPermissions: req.modulePermissions,
        accessLevel: {
          canView: req.modulePermissions?.can_view || false,
          canEdit: req.modulePermissions?.can_edit || false,
          canDelete: req.modulePermissions?.can_delete || false
        },
        timestamp: new Date().toISOString()
      }
    });
  }
);

// Example of Module-Specific Action Routes with Different Permission Levels
app.get('/api/hr/employees', 
  authMiddleware, 
  userModulePermissionMiddleware('HR', 'can_view'),
  (req, res) => {
    res.json({
      success: true,
      message: 'HR Employees List',
      data: {
        employees: [
          // Sample data
          { id: 1, name: 'John Doe', position: 'Developer' },
          { id: 2, name: 'Jane Smith', position: 'Designer' }
        ],
        userPermissions: req.modulePermissions,
        timestamp: new Date().toISOString()
      }
    });
  }
);

app.post('/api/hr/employees', 
  authMiddleware, 
  userModulePermissionMiddleware('HR', 'can_edit'),
  (req, res) => {
    res.json({
      success: true,
      message: 'Employee created successfully',
      data: {
        message: 'This would create a new employee',
        userPermissions: req.modulePermissions,
        timestamp: new Date().toISOString()
      }
    });
  }
);

app.delete('/api/hr/employees/:id', 
  authMiddleware, 
  userModulePermissionMiddleware('HR', 'can_delete'),
  (req, res) => {
    res.json({
      success: true,
      message: 'Employee deleted successfully',
      data: {
        employeeId: req.params.id,
        userPermissions: req.modulePermissions,
        timestamp: new Date().toISOString()
      }
    });
  }
);

// === API Documentation Route ===
app.get('/api/docs', (req, res) => {
  res.json({
    title: 'Udhavi Foundation API Documentation',
    version: '3.0.0',
    description: 'Complete User-Based Access Control API with user, role, and module management',
    endpoints: {
      authentication: {
        login: 'POST /api/auth/login',
        logout: 'POST /api/auth/logout',
        profile: 'GET /api/auth/profile',
        verifyToken: 'POST /api/auth/verify-token',
        refreshToken: 'POST /api/auth/refresh-token'
      },
      userManagement: {
        getAllUsers: 'GET /api/users',
        createUser: 'POST /api/users',
        getUserById: 'GET /api/users/:id',
        updateProfile: 'PUT /api/users/profile',
        changePassword: 'PUT /api/users/change-password',
        updateUser: 'PUT /api/users/:id',
        resetPassword: 'PUT /api/users/:id/reset-password',
        deleteUser: 'DELETE /api/users/:id',
        getUserStats: 'GET /api/users/stats'
      },
      userPermissions: {
        getUserPermissions: 'GET /api/users/:userId/permissions',
        updateUserPermissions: 'PUT /api/users/:userId/permissions',
        getAvailableModules: 'GET /api/users/:userId/available-modules',
        copyPermissions: 'POST /api/permissions/copy',
        getPermissionsSummary: 'GET /api/permissions/summary'
      },
      roleManagement: {
        getAllRoles: 'GET /api/roles',
        createRole: 'POST /api/roles',
        getRoleSummary: 'GET /api/roles/summary',
        getRolePermissions: 'GET /api/roles/:roleId/permissions',
        getAllModulesForRole: 'GET /api/roles/:roleId/modules',
        updateRolePermissions: 'PUT /api/roles/:roleId/permissions',
        deleteRole: 'DELETE /api/roles/:roleId'
      },
      moduleManagement: {
        getAllModules: 'GET /api/modules',
        createModule: 'POST /api/modules'
      },
      dashboards: {
        superAdmin: 'GET /api/superadmin/dashboard',
        admin: 'GET /api/admin/dashboard',
        crm: 'GET /api/crm/dashboard',
        hr: 'GET /api/hr/dashboard',
        finance: 'GET /api/finance/dashboard'
      },
      moduleActions: {
        hrEmployees: 'GET /api/hr/employees',
        createEmployee: 'POST /api/hr/employees',
        deleteEmployee: 'DELETE /api/hr/employees/:id'
      },
      dropdowns: {
        all: 'GET /api/dropdown/all',
        states: 'GET /api/dropdown/states',
        serviceTypes: 'GET /api/dropdown/service-types'
      }
    },
    authentication: {
      type: 'Bearer Token',
      header: 'Authorization: Bearer <token>',
      note: 'Get token from /api/auth/login'
    },
    permissionSystem: {
      type: 'User-Based Permissions',
      description: 'Individual users are assigned specific module permissions',
      permissions: ['can_view', 'can_edit', 'can_delete'],
      note: 'SuperAdmin has access to all modules and can manage user permissions'
    }
  });
});

// === Error Handling ===
app.use((err, req, res, next) => {
  //console.error('Unhandled Error:', err);
  res.status(500).json({
    success: false,
    error: {
      message: err.message || 'Internal server error',
      type: err.name || 'Error',
      timestamp: new Date().toISOString()
    },
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      message: 'Route not found',
      path: req.originalUrl,
      method: req.method,
      timestamp: new Date().toISOString(),
      availableEndpoints: [
        'GET / - API Information',
        'GET /health - Health Check',
        'GET /api/docs - API Documentation',
        'POST /api/auth/login - User Login',
        'GET /api/auth/profile - User Profile',
        'GET /api/users - Get All Users',
        'GET /api/users/:userId/permissions - Get User Permissions',
        'PUT /api/users/:userId/permissions - Update User Permissions',
        'GET /api/roles - Get All Roles',
        'GET /api/modules - Get All Modules',
        'GET /api/dropdown/all - Dropdown Data',
        'POST /api/registration/initialize - Start Registration'
      ],
      documentation: '/api/docs'
    },
  });
});

// === Start Server ===
const PORT = process.env.PORT || 3000;

// Graceful startup
const startServer = async () => {
  try {
    // Test database connection
    await db.execute('SELECT 1');
    //console.log('✅ Database connection successful');
    
    app.listen(PORT, () => {
      //console.log('🚀 ========================================');
      //console.log(`🚀 Udhavi Foundation API Server Started`);
      //console.log(`🚀 Server running at: http://localhost:${PORT}`);
      //console.log(`🚀 Environment: ${process.env.NODE_ENV || 'development'}`);
      //console.log(`🚀 API Documentation: http://localhost:${PORT}/api/docs`);
      //console.log(`🚀 Health Check: http://localhost:${PORT}/health`);
      //console.log('🚀 ========================================');
      //console.log('📋 Available Features:');
      //console.log('   🔐 Authentication & Authorization');
      //console.log('   👥 User Management');
      //console.log('   🎭 Role Management');
      //console.log('   🧩 Module Management');
      //console.log('   🔒 User-Based Permissions (NEW)');
      //console.log('   📊 Dashboard APIs');
      //console.log('   📝 Registration System');
      //console.log('   📈 Activity Logging');
      //console.log('🚀 ========================================');
    });
  } catch (error) {
    //console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

module.exports = app;