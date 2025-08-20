// routes/registration_routes.js
const express = require('express');
const router = express.Router();
const registrationController = require('../controller/registration_controller');
const dropdownController = require('../controller/dropdown_controller');
const { uploadConfigs, handleUploadError } = require('../utils/uploadUtil');

/**
 * @swagger
 * components:
 *   schemas:
 *     RegistrationSession:
 *       type: object
 *       properties:
 *         sessionToken:
 *           type: string
 *           description: Unique session identifier
 *         registrationId:
 *           type: integer
 *           description: Registration ID in database
 *         currentStep:
 *           type: integer
 *           description: Current step in registration process (1-6)
 */

/**
 * @swagger
 * tags:
 *   name: Registration
 *   description: Multi-step user registration system
 */

/**
 * @swagger
 * tags:
 *   name: Registration Dropdowns
 *   description: Dropdown data for registration forms
 */

// ====== INITIALIZATION ROUTES ======

/**
 * @swagger
 * /registration/initialize:
 *   post:
 *     summary: Initialize a new registration session
 *     tags: [Registration]
 *     responses:
 *       200:
 *         description: Registration session created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/RegistrationSession'
 */
router.post('/initialize', registrationController.initializeRegistration);

/**
 * @swagger
 * /registration/status/{sessionToken}:
 *   get:
 *     summary: Get registration status and current step
 *     tags: [Registration]
 *     parameters:
 *       - in: path
 *         name: sessionToken
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Registration status retrieved successfully
 */
router.get('/status/:sessionToken', registrationController.getRegistrationStatus);

/**
 * @swagger
 * /registration/complete/{sessionToken}:
 *   get:
 *     summary: Get complete registration data
 *     tags: [Registration]
 *     parameters:
 *       - in: path
 *         name: sessionToken
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Complete registration data retrieved successfully
 */
router.get('/complete/:sessionToken', registrationController.getCompleteRegistration);

/**
 * @swagger
 * /registration/step-data/{sessionToken}/{step}:
 *   get:
 *     summary: Get data for a specific step
 *     tags: [Registration]
 *     parameters:
 *       - in: path
 *         name: sessionToken
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: step
 *         required: true
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 6
 *     responses:
 *       200:
 *         description: Step data retrieved successfully
 *       400:
 *         description: Invalid step number
 *       404:
 *         description: Registration session not found
 */
router.get('/step-data/:sessionToken/:step', registrationController.getStepData);

// ====== STEP 1: PERSONAL INFORMATION ======

/**
 * @swagger
 * /registration/step1/{sessionToken}:
 *   post:
 *     summary: Save personal information (Step 1)
 *     tags: [Registration]
 *     parameters:
 *       - in: path
 *         name: sessionToken
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - date_of_birth
 *               - gender_id
 *               - nationality_id
 *               - id_proof_type_id
 *               - id_proof_number
 *             properties:
 *               date_of_birth:
 *                 type: string
 *                 format: date
 *               gender_id:
 *                 type: integer
 *               nationality_id:
 *                 type: integer
 *               languages_known:
 *                 type: string
 *               id_proof_type_id:
 *                 type: integer
 *               id_proof_number:
 *                 type: string
 *               profile_photo:
 *                 type: string
 *                 format: binary
 *               id_proof_document:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Personal information saved successfully
 */
router.post('/step1/:sessionToken', 
  uploadConfigs.multipleDocuments,
  handleUploadError,
  registrationController.savePersonalInfo
);

// ====== STEP 2: CONTACT & ADDRESS ======

/**
 * @swagger
 * /registration/step2/{sessionToken}:
 *   post:
 *     summary: Save contact and address details (Step 2)
 *     tags: [Registration]
 *     parameters:
 *       - in: path
 *         name: sessionToken
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               current_address:
 *                 type: string
 *               permanent_address:
 *                 type: string
 *               city:
 *                 type: string
 *               state_id:
 *                 type: integer
 *               pincode:
 *                 type: string
 *               preferred_location_id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Contact and address details saved successfully
 */
router.post('/step2/:sessionToken', registrationController.saveContactAddress);

// ====== STEP 3: SERVICE INFORMATION ======

/**
 * @swagger
 * /registration/step3/{sessionToken}:
 *   post:
 *     summary: Save service information (Step 3)
 *     tags: [Registration]
 *     parameters:
 *       - in: path
 *         name: sessionToken
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               service_type_id:
 *                 type: integer
 *               work_type_id:
 *                 type: integer
 *               years_of_experience:
 *                 type: integer
 *               expected_salary:
 *                 type: number
 *               available_days:
 *                 type: array
 *                 items:
 *                   type: integer
 *               time_slots:
 *                 type: array
 *                 items:
 *                   type: integer
 *               service_image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Service information saved successfully
 */
router.post('/step3/:sessionToken',
  uploadConfigs.serviceImage,
  handleUploadError,
  registrationController.saveServiceInfo
);

// ====== STEP 4: BACKGROUND & REFERENCE CHECK ======

/**
 * @swagger
 * /registration/step4/{sessionToken}:
 *   post:
 *     summary: Save background and reference check (Step 4)
 *     tags: [Registration]
 *     parameters:
 *       - in: path
 *         name: sessionToken
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               police_verification_done:
 *                 type: boolean
 *               police_verification_document:
 *                 type: string
 *                 format: binary
 *               reference1_name:
 *                 type: string
 *               reference1_contact:
 *                 type: string
 *               reference1_relationship_id:
 *                 type: integer
 *               reference2_name:
 *                 type: string
 *               reference2_contact:
 *                 type: string
 *               reference2_relationship_id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Background and reference check saved successfully
 */
router.post('/step4/:sessionToken',
  uploadConfigs.policeVerification,
  handleUploadError,
  registrationController.saveBackgroundCheck
);

// ====== STEP 5: DOCUMENT UPLOADS ======

/**
 * @swagger
 * /registration/step5/{sessionToken}:
 *   post:
 *     summary: Upload documents (Step 5)
 *     tags: [Registration]
 *     parameters:
 *       - in: path
 *         name: sessionToken
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               resume_bio_data:
 *                 type: string
 *                 format: binary
 *               driving_license:
 *                 type: string
 *                 format: binary
 *               experience_certificates:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Documents uploaded successfully
 */
router.post('/step5/:sessionToken',
  uploadConfigs.multipleDocuments,
  handleUploadError,
  registrationController.saveDocumentUploads
);

// ====== STEP 6: ACCOUNT INFORMATION (FINAL) ======

/**
 * @swagger
 * /registration/step6/{sessionToken}:
 *   post:
 *     summary: Save account information and complete registration (Step 6)
 *     tags: [Registration]
 *     parameters:
 *       - in: path
 *         name: sessionToken
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - full_name
 *               - email_address
 *               - mobile_number
 *               - password
 *               - terms_accepted
 *               - information_confirmed
 *             properties:
 *               full_name:
 *                 type: string
 *               email_address:
 *                 type: string
 *                 format: email
 *               mobile_number:
 *                 type: string
 *               password:
 *                 type: string
 *               bank_account_holder_name:
 *                 type: string
 *               account_number:
 *                 type: string
 *               ifsc_code:
 *                 type: string
 *               cancelled_cheque_passbook:
 *                 type: string
 *                 format: binary
 *               terms_accepted:
 *                 type: boolean
 *               information_confirmed:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Registration completed successfully
 *       400:
 *         description: Validation error or duplicate email/mobile
 */
router.post('/step6/:sessionToken',
  uploadConfigs.bankDocument,
  handleUploadError,
  registrationController.saveAccountInfo
);

// ====== DROPDOWN ROUTES ======

/**
 * @swagger
 * /registration/dropdowns/all:
 *   get:
 *     summary: Get all dropdown data at once
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: All dropdown data retrieved successfully
 */
router.get('/dropdowns/all', dropdownController.getAllDropdownData);

/**
 * @swagger
 * /registration/dropdowns/preferred-locations:
 *   get:
 *     summary: Get preferred locations
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of preferred locations
 */
router.get('/dropdowns/preferred-locations', dropdownController.getPreferredLocations);

/**
 * @swagger
 * /registration/dropdowns/states:
 *   get:
 *     summary: Get all states
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of all states
 */
router.get('/dropdowns/states', dropdownController.getAllStates);

/**
 * @swagger
 * /registration/dropdowns/cities/{stateId}:
 *   get:
 *     summary: Get cities by state
 *     tags: [Registration Dropdowns]
 *     parameters:
 *       - in: path
 *         name: stateId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: List of cities for the state
 */
router.get('/dropdowns/cities/:stateId', dropdownController.getCitiesByState);

/**
 * @swagger
 * /registration/dropdowns/districts/{stateId}:
 *   get:
 *     summary: Get districts by state
 *     tags: [Registration Dropdowns]
 *     parameters:
 *       - in: path
 *         name: stateId
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: List of districts for the state
 */
router.get('/dropdowns/districts/:stateId', dropdownController.getDistrictsByState);

/**
 * @swagger
 * /registration/dropdowns/service-types:
 *   get:
 *     summary: Get all service types
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of service types
 */
router.get('/dropdowns/service-types', dropdownController.getServiceTypes);

/**
 * @swagger
 * /registration/dropdowns/work-types:
 *   get:
 *     summary: Get all work types
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of work types
 */
router.get('/dropdowns/work-types', dropdownController.getWorkTypes);

/**
 * @swagger
 * /registration/dropdowns/genders:
 *   get:
 *     summary: Get all genders
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of genders
 */
router.get('/dropdowns/genders', dropdownController.getGenders);

/**
 * @swagger
 * /registration/dropdowns/nationalities:
 *   get:
 *     summary: Get all nationalities
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of nationalities
 */
router.get('/dropdowns/nationalities', dropdownController.getNationalities);

/**
 * @swagger
 * /registration/dropdowns/id-proof-types:
 *   get:
 *     summary: Get all ID proof types
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of ID proof types
 */
router.get('/dropdowns/id-proof-types', dropdownController.getIdProofTypes);

/**
 * @swagger
 * /registration/dropdowns/available-days:
 *   get:
 *     summary: Get all available days
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of available days
 */
router.get('/dropdowns/available-days', dropdownController.getAvailableDays);

/**
 * @swagger
 * /registration/dropdowns/time-slots:
 *   get:
 *     summary: Get all time slots
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of time slots
 */
router.get('/dropdowns/time-slots', dropdownController.getTimeSlots);

/**
 * @swagger
 * /registration/dropdowns/relationship-types:
 *   get:
 *     summary: Get all relationship types
 *     tags: [Registration Dropdowns]
 *     responses:
 *       200:
 *         description: List of relationship types
 */
router.get('/dropdowns/relationship-types', dropdownController.getRelationshipTypes);

module.exports = router;