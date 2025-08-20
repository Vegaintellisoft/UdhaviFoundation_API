// routes/modules.js
const express = require('express');
const router = express.Router();

const db = require('../database/connection');
const authMiddleware = require('../middleware/auth');
const { modulePermissionMiddleware } = require('../middleware/permissions');

// CRM Routes
router.get('/crm/customers', authMiddleware, modulePermissionMiddleware('CRM', 'can_view'), async (req, res) => {
  try {
    // Sample CRM data - replace with actual database queries
    const customers = [
      { id: 1, name: 'John Doe', email: 'john@example.com', phone: '123-456-7890' },
      { id: 2, name: 'Jane Smith', email: 'jane@example.com', phone: '098-765-4321' }
    ];

    res.json({ customers, user: req.user });
  } catch (error) {
    console.error('CRM customers error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.post('/crm/customers', authMiddleware, modulePermissionMiddleware('CRM', 'can_edit'), async (req, res) => {
  try {
    const { name, email, phone } = req.body;
    
    // Sample customer creation - replace with actual database insert
    const newCustomer = { id: Date.now(), name, email, phone };
    
    res.status(201).json({ message: 'Customer created successfully', customer: newCustomer });
  } catch (error) {
    console.error('Create customer error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.delete('/crm/customers/:id', authMiddleware, modulePermissionMiddleware('CRM', 'can_delete'), async (req, res) => {
  try {
    const { id } = req.params;
    
    // Sample customer deletion - replace with actual database delete
    res.json({ message: `Customer ${id} deleted successfully` });
  } catch (error) {
    console.error('Delete customer error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// HR Routes
router.get('/hr/employees', authMiddleware, modulePermissionMiddleware('HR', 'can_view'), async (req, res) => {
  try {
    // Sample HR data - replace with actual database queries
    const employees = [
      { id: 1, name: 'Alice Johnson', department: 'Engineering', position: 'Software Developer' },
      { id: 2, name: 'Bob Wilson', department: 'Marketing', position: 'Marketing Manager' }
    ];

    res.json({ employees, user: req.user });
  } catch (error) {
    console.error('HR employees error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.post('/hr/employees', authMiddleware, modulePermissionMiddleware('HR', 'can_edit'), async (req, res) => {
  try {
    const { name, department, position } = req.body;
    
    // Sample employee creation - replace with actual database insert
    const newEmployee = { id: Date.now(), name, department, position };
    
    res.status(201).json({ message: 'Employee created successfully', employee: newEmployee });
  } catch (error) {
    console.error('Create employee error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.delete('/hr/employees/:id', authMiddleware, modulePermissionMiddleware('HR', 'can_delete'), async (req, res) => {
  try {
    const { id } = req.params;
    
    // Sample employee deletion - replace with actual database delete
    res.json({ message: `Employee ${id} deleted successfully` });
  } catch (error) {
    console.error('Delete employee error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Finance Routes
router.get('/finance/transactions', authMiddleware, modulePermissionMiddleware('Finance', 'can_view'), async (req, res) => {
  try {
    // Sample Finance data - replace with actual database queries
    const transactions = [
      { id: 1, amount: 5000, type: 'income', description: 'Product Sale', date: '2025-08-01' },
      { id: 2, amount: 1200, type: 'expense', description: 'Office Rent', date: '2025-08-02' }
    ];

    res.json({ transactions, user: req.user });
  } catch (error) {
    console.error('Finance transactions error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.post('/finance/transactions', authMiddleware, modulePermissionMiddleware('Finance', 'can_edit'), async (req, res) => {
  try {
    const { amount, type, description } = req.body;
    
    // Sample transaction creation - replace with actual database insert
    const newTransaction = { 
      id: Date.now(), 
      amount, 
      type, 
      description, 
      date: new Date().toISOString().split('T')[0] 
    };
    
    res.status(201).json({ message: 'Transaction created successfully', transaction: newTransaction });
  } catch (error) {
    console.error('Create transaction error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

router.delete('/finance/transactions/:id', authMiddleware, modulePermissionMiddleware('Finance', 'can_delete'), async (req, res) => {
  try {
    const { id } = req.params;
    
    // Sample transaction deletion - replace with actual database delete
    res.json({ message: `Transaction ${id} deleted successfully` });
  } catch (error) {
    console.error('Delete transaction error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router;
