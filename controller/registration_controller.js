// controller/registration_controller.js - FIXED VERSION
const db = require('../database/connection'); // Changed from '../db' to match server.js
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const queries = require('../queries/registration_queries');

// Use db.execute instead of promisified db.query to match your server setup
class RegistrationController {
    // Initialize registration session
    static async initializeRegistration(req, res) {
        try {
            const sessionToken = crypto.randomBytes(32).toString('hex');
            
            const [result] = await db.execute(queries.createRegistrationSession, [sessionToken]);
            
            res.json({
                success: true,
                message: 'Registration session initialized',
                data: {
                    sessionToken,
                    registrationId: result.insertId,
                    currentStep: 1,
                    totalSteps: 6
                }
            });
            
        } catch (error) {
            console.error('Initialize registration error:', error);
            res.status(500).json({
                success: false,
                error: { message: 'Failed to initialize registration' }
            });
        }
    }

    // Get complete registration data
    static async getCompleteRegistration(req, res) {
        try {
            const { sessionToken } = req.params;
            
            const [results] = await db.execute(queries.getCompleteRegistrationData, [sessionToken]);
            
            if (results.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: { message: 'Registration not found' }
                });
            }
            
            res.json({
                success: true,
                data: results[0]
            });
            
        } catch (error) {
            console.error('Get complete registration error:', error);
            res.status(500).json({
                success: false,
                error: { message: 'Failed to fetch registration data' }
            });
        }
    }

    // Get specific step data
    static async getStepData(req, res) {
        console.log('🔍 getStepData called');
        console.log('📝 Request params:', req.params);
        
        try {
            const { sessionToken, step } = req.params;
            
            console.log('🔍 Looking for session:', sessionToken, 'step:', step);
            
            // First get registration ID
            const [sessionResults] = await db.execute(queries.getRegistrationBySession, [sessionToken]);
            
            console.log('📊 Session results:', sessionResults);
            
            if (sessionResults.length === 0) {
                console.log('❌ No session found');
                return res.status(404).json({
                    success: false,
                    error: { message: 'Registration session not found' }
                });
            }
            
            const registrationId = sessionResults[0].registration_id;
            console.log('✅ Found registration ID:', registrationId);
            
            let results;
            
            switch (step) {
                case '1':
                    console.log('📋 Getting personal info...');
                    [results] = await db.execute(queries.getPersonalInfo, [registrationId]);
                    break;
                case '2':
                    console.log('📋 Getting contact address...');
                    [results] = await db.execute(queries.getContactAddress, [registrationId]);
                    break;
                case '3':
                    console.log('📋 Getting service info...');
                    [results] = await db.execute(queries.getServiceInfo, [registrationId]);
                    break;
                case '4':
                    console.log('📋 Getting background check...');
                    [results] = await db.execute(queries.getBackgroundCheck, [registrationId]);
                    break;
                case '5':
                    console.log('📋 Getting document uploads...');
                    [results] = await db.execute(queries.getDocumentUploads, [registrationId]);
                    break;
                case '6':
                    console.log('📋 Getting account info...');
                    [results] = await db.execute(queries.getAccountInfo, [registrationId]);
                    break;
                default:
                    console.log('❌ Invalid step:', step);
                    return res.status(400).json({
                        success: false,
                        error: { message: 'Invalid step number' }
                    });
            }
            
            console.log('📊 Query results:', results);
            
            res.json({
                success: true,
                data: results[0] || null
            });
            
        } catch (error) {
            console.error('❌ Get step data error:', error);
            console.error('❌ Error stack:', error.stack);
            res.status(500).json({
                success: false,
                error: { 
                    message: 'Failed to fetch step data',
                    details: error.message
                }
            });
        }
    }

    // Save personal information (Step 1)
    static async savePersonalInfo(req, res) {
        console.log('🔄 Step 1 - savePersonalInfo called');
        console.log('📝 Request params:', req.params);
        console.log('📝 Request body:', req.body);
        console.log('📝 Request files:', req.files);
        
        try {
            const { sessionToken } = req.params;
            const {
                date_of_birth, gender_id, nationality_id,
                languages_known, id_proof_type_id, id_proof_number
            } = req.body;

            console.log('🔍 Extracted data:', {
                sessionToken, date_of_birth, gender_id, nationality_id,
                languages_known, id_proof_type_id, id_proof_number
            });

            // Get registration ID
            console.log('🔍 Looking up registration for session:', sessionToken);
            const [sessionResults] = await db.execute(queries.getRegistrationBySession, [sessionToken]);

            console.log('🔍 Session lookup results:', sessionResults);

            if (sessionResults.length === 0) {
                console.log('❌ No registration found for session token');
                return res.status(404).json({
                    success: false,
                    error: { message: 'Registration session not found' }
                });
            }

            const registrationId = sessionResults[0].registration_id;
            console.log('✅ Found registration ID:', registrationId);

            // Handle file uploads
            let profile_photo = null;
            let id_proof_document = null;

            if (req.files) {
                console.log('📁 Processing file uploads:', Object.keys(req.files));
                if (req.files.profile_photo) {
                    profile_photo = req.files.profile_photo[0].filename;
                    console.log('📷 Profile photo:', profile_photo);
                }
                if (req.files.id_proof_document) {
                    id_proof_document = req.files.id_proof_document[0].filename;
                    console.log('📄 ID proof document:', id_proof_document);
                }
            } else {
                console.log('📁 No files uploaded');
            }

            console.log('💾 Inserting personal info into database...');
            await db.execute(queries.insertPersonalInfo, [
                registrationId, date_of_birth, gender_id, profile_photo, nationality_id,
                languages_known, id_proof_type_id, id_proof_number, id_proof_document
            ]);

            console.log('✅ Personal info inserted successfully');

            // Update current step
            console.log('🔄 Updating registration step to 2...');
            await db.execute(queries.updateRegistrationStep, [2, sessionToken]);

            console.log('✅ Step 1 completed successfully');
            res.json({
                success: true,
                message: 'Personal information saved successfully',
                data: { currentStep: 2 }
            });

        } catch (error) {
            console.error('❌ Save personal info error:', error);
            console.error('❌ Error stack:', error.stack);
            res.status(500).json({
                success: false,
                error: { 
                    message: 'Failed to save personal information',
                    details: error.message 
                }
            });
        }
    }

    // Save contact address (Step 2)
    static async saveContactAddress(req, res) {
        try {
            const { sessionToken } = req.params;
            const {
                current_address, permanent_address, city, state_id, 
                pincode, preferred_location_id
            } = req.body;

            const [sessionResults] = await db.execute(queries.getRegistrationBySession, [sessionToken]);

            if (sessionResults.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: { message: 'Registration session not found' }
                });
            }

            const registrationId = sessionResults[0].registration_id;

            await db.execute(queries.insertContactAddress, [
                registrationId, current_address, permanent_address, city, state_id, 
                pincode, preferred_location_id
            ]);

            await db.execute(queries.updateRegistrationStep, [3, sessionToken]);

            res.json({
                success: true,
                message: 'Contact information saved successfully',
                data: { currentStep: 3 }
            });

        } catch (error) {
            console.error('Save contact address error:', error);
            res.status(500).json({
                success: false,
                error: { message: 'Failed to save contact information' }
            });
        }
    }

    // Save service information (Step 3)
    static async saveServiceInfo(req, res) {
        try {
            const { sessionToken } = req.params;
            const {
                service_type_ids, work_type_ids, experience_years,
                available_day_ids, time_slot_ids, hourly_rate,
                service_description
            } = req.body;

            const [sessionResults] = await db.execute(queries.getRegistrationBySession, [sessionToken]);

            if (sessionResults.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: { message: 'Registration session not found' }
                });
            }

            const registrationId = sessionResults[0].registration_id;

            let service_image = null;
            if (req.file) {
                service_image = req.file.filename;
            }

            await db.execute(queries.insertServiceInfo, [
                registrationId, JSON.stringify(service_type_ids), JSON.stringify(work_type_ids),
                experience_years, JSON.stringify(available_day_ids), JSON.stringify(time_slot_ids),
                hourly_rate, service_description, service_image
            ]);

            await db.execute(queries.updateRegistrationStep, [4, sessionToken]);

            res.json({
                success: true,
                message: 'Service information saved successfully',
                data: { currentStep: 4 }
            });

        } catch (error) {
            console.error('Save service info error:', error);
            res.status(500).json({
                success: false,
                error: { message: 'Failed to save service information' }
            });
        }
    }

    // Save background check (Step 4)
    // static async saveBackgroundCheck(req, res) {
    //     try {
    //         const { sessionToken } = req.params;
    //         const { has_police_verification, criminal_record_details } = req.body;

    //         const [sessionResults] = await db.execute(queries.getRegistrationBySession, [sessionToken]);

    //         if (sessionResults.length === 0) {
    //             return res.status(404).json({
    //                 success: false,
    //                 error: { message: 'Registration session not found' }
    //             });
    //         }

    //         const registrationId = sessionResults[0].registration_id;

    //         let police_verification_document = null;
    //         if (req.file) {
    //             police_verification_document = req.file.filename;
    //         }

    //         await db.execute(queries.insertBackgroundCheck, [
    //             registrationId, has_police_verification, police_verification_document, criminal_record_details
    //         ]);

    //         await db.execute(queries.updateRegistrationStep, [5, sessionToken]);

    //         res.json({
    //             success: true,
    //             message: 'Background check information saved successfully',
    //             data: { currentStep: 5 }
    //         });

    //     } catch (error) {
    //         console.error('Save background check error:', error);
    //         res.status(500).json({
    //             success: false,
    //             error: { message: 'Failed to save background check information' }
    //         });
    //     }
    // }

static async saveBackgroundCheck(req, res) {
    console.log('🔄 Step 4 - saveBackgroundCheck called');
    console.log('📝 Request params:', req.params);
    console.log('📝 Request body:', req.body);
    console.log('📝 Request file:', req.file);
    
    try {
        const { sessionToken } = req.params;
        const {
            police_verification_done,
            has_police_verification,
            criminal_record_details,
            reference1_name,
            reference1_contact,
            reference1_relationship_id,
            reference2_name,
            reference2_contact,
            reference2_relationship_id
        } = req.body;

        console.log('🔍 Extracted data:', {
            sessionToken,
            police_verification_done,
            has_police_verification,
            criminal_record_details,
            reference1_name,
            reference1_contact,
            reference1_relationship_id,
            reference2_name,
            reference2_contact,
            reference2_relationship_id
        });

        // Get registration ID
        const [sessionResults] = await db.execute(queries.getRegistrationBySession, [sessionToken]);

        if (sessionResults.length === 0) {
            return res.status(404).json({
                success: false,
                error: { message: 'Registration session not found' }
            });
        }

        const registrationId = sessionResults[0].registration_id;
        console.log('✅ Found registration ID:', registrationId);

        // Handle file upload
        let police_verification_document = null;
        if (req.file) {
            police_verification_document = req.file.filename;
            console.log('📄 Police verification document:', police_verification_document);
        }

        // Convert boolean values properly
        const policeVerificationDone = police_verification_done === 'true' || police_verification_done === true || police_verification_done === 1;
        const hasPoliceVerification = has_police_verification === 'true' || has_police_verification === true || has_police_verification === 1;

        console.log('💾 Inserting background check data...');
        
        // Insert with all the fields that match your table structure
        await db.execute(queries.insertBackgroundCheck, [
            registrationId,
            policeVerificationDone ? 1 : 0,  // police_verification_done
            police_verification_document,     // police_verification_document
            hasPoliceVerification ? 1 : 0,    // has_police_verification
            criminal_record_details || null,  // criminal_record_details
            reference1_name || null,          // reference1_name
            reference1_contact || null,       // reference1_contact
            reference1_relationship_id || null, // reference1_relationship_id
            reference2_name || null,          // reference2_name
            reference2_contact || null,       // reference2_contact
            reference2_relationship_id || null  // reference2_relationship_id
        ]);

        console.log('✅ Background check inserted successfully');

        // Update current step
        await db.execute(queries.updateRegistrationStep, [5, sessionToken]);

        res.json({
            success: true,
            message: 'Background check information saved successfully',
            data: { currentStep: 5 }
        });

    } catch (error) {
        console.error('❌ Save background check error:', error);
        console.error('❌ Error details:', {
            message: error.message,
            code: error.code,
            errno: error.errno,
            sqlState: error.sqlState,
            sqlMessage: error.sqlMessage
        });
        
        res.status(500).json({
            success: false,
            error: { 
                message: 'Failed to save background check information',
                details: error.message,
                code: error.code
            }
        });
    }
}

    // Save document uploads (Step 5)
    static async saveDocumentUploads(req, res) {
        console.log('🔄 Step 5 - saveDocumentUploads called');
        console.log('📝 Request params:', req.params);
        console.log('📝 Request files:', req.files);
        
        try {
            const { sessionToken } = req.params;

            const [sessionResults] = await db.execute(queries.getRegistrationBySession, [sessionToken]);

            if (sessionResults.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: { message: 'Registration session not found' }
                });
            }

            const registrationId = sessionResults[0].registration_id;

            let resume_bio_data = null;
            let driving_license = null;
            let experience_certificates = null;

            if (req.files) {
                console.log('📁 Processing uploaded files...');
                
                if (req.files.resume_bio_data && req.files.resume_bio_data[0]) {
                    resume_bio_data = req.files.resume_bio_data[0].filename;
                    console.log('📄 Resume/Bio-data:', resume_bio_data);
                }
                
                if (req.files.driving_license && req.files.driving_license[0]) {
                    driving_license = req.files.driving_license[0].filename;
                    console.log('🚗 Driving license:', driving_license);
                }
                
                if (req.files.experience_certificates && req.files.experience_certificates[0]) {
                    experience_certificates = req.files.experience_certificates[0].filename;
                    console.log('📜 Experience certificates:', experience_certificates);
                }
            }

            console.log('💾 Inserting document uploads into database...');
            await db.execute(queries.insertDocumentUploads, [
                registrationId, 
                resume_bio_data,
                driving_license, 
                experience_certificates
            ]);

            await db.execute(queries.updateRegistrationStep, [6, sessionToken]);

            console.log('✅ Step 5 completed successfully');
            res.json({
                success: true,
                message: 'Documents uploaded successfully',
                data: { currentStep: 6 }
            });

        } catch (error) {
            console.error('❌ Save document uploads error:', error);
            res.status(500).json({
                success: false,
                error: { 
                    message: 'Failed to upload documents',
                    details: error.message
                }
            });
        }
    }

    // Save account information (Step 6) - Complete registration
    static async saveAccountInfo(req, res) {
        const connection = await db.getConnection();
        
        try {
            await connection.beginTransaction();
            
            const { sessionToken } = req.params;
            const {
                full_name,
                email_address,
                mobile_number,
                password,
                bank_account_holder_name,
                account_number,
                ifsc_code,
                terms_accepted,
                information_confirmed
            } = req.body;

            console.log('🔄 Step 6 - Processing account info:', { sessionToken, email_address });

            // Validate required fields
            const missingFields = [];
            if (!full_name) missingFields.push('full_name');
            if (!email_address) missingFields.push('email_address');
            if (!mobile_number) missingFields.push('mobile_number');
            if (!password) missingFields.push('password');
            if (!terms_accepted) missingFields.push('terms_accepted');
            if (!information_confirmed) missingFields.push('information_confirmed');

            if (missingFields.length > 0) {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    error: { 
                        message: `Missing required fields: ${missingFields.join(', ')}`,
                        missingFields 
                    }
                });
            }

            // Get session and check for duplicates
            const [sessionResults] = await connection.execute(queries.getRegistrationBySession, [sessionToken]);
            const [emailResults] = await connection.execute(queries.checkEmailExistsSimple, [email_address]);
            const [mobileResults] = await connection.execute(queries.checkMobileExistsSimple, [mobile_number]);

            if (sessionResults.length === 0) {
                await connection.rollback();
                return res.status(404).json({
                    success: false,
                    error: { message: 'Registration session not found' }
                });
            }

            const registrationId = sessionResults[0].registration_id;

            if (emailResults.length > 0) {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    error: { message: 'Email address already exists' }
                });
            }

            if (mobileResults.length > 0) {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    error: { message: 'Mobile number already exists' }
                });
            }

            // Hash password
            const hashedPassword = await bcrypt.hash(password, 12);

            // Handle file upload
            let cancelled_cheque_passbook = null;
            if (req.file) {
                cancelled_cheque_passbook = req.file.filename;
            }

            // Insert account information
            const [insertResult] = await connection.execute(queries.insertAccountInfo, [
                registrationId,
                full_name,
                email_address,
                mobile_number,
                hashedPassword,
                bank_account_holder_name || null,
                account_number || null,
                ifsc_code || null,
                cancelled_cheque_passbook,
                terms_accepted === true || terms_accepted === 'true',
                information_confirmed === true || information_confirmed === 'true'
            ]);

            // Complete registration
            await connection.execute(queries.completeRegistration, [sessionToken]);

            await connection.commit();

            res.json({
                success: true,
                message: 'Registration completed successfully! Your application is under review.',
                data: {
                    registrationCompleted: true,
                    userId: registrationId,
                    status: 'pending_approval',
                    accountId: insertResult.insertId
                }
            });

        } catch (error) {
            if (connection) {
                await connection.rollback();
            }
            console.error('❌ Save account info error:', error);
            res.status(500).json({
                success: false,
                error: { 
                    message: 'Failed to complete registration',
                    details: error.message
                }
            });
        } finally {
            if (connection) {
                connection.release();
            }
        }
    }

    // Get registration status
    static async getRegistrationStatus(req, res) {
        try {
            const { sessionToken } = req.params;
            
            const [results] = await db.execute(queries.getRegistrationBySession, [sessionToken]);
            
            if (results.length === 0) {
                return res.status(404).json({
                    success: false,
                    error: { message: 'Registration session not found' }
                });
            }
            
            const session = results[0];
            
            res.json({
                success: true,
                data: {
                    sessionToken,
                    registrationId: session.registration_id,
                    currentStep: session.current_step,
                    totalSteps: 6,
                    isCompleted: session.is_completed
                }
            });
        } catch (error) {
            console.error('Get registration status error:', error);
            res.status(500).json({
                success: false,
                error: { message: 'Failed to get registration status' }
            });
        }
    }

    // Get all dropdown data for registration
    static async getAllDropdownData(req, res) {
        try {
            const [
                [genders], [nationalities], [idProofTypes], [states], [preferredLocations],
                [serviceTypes], [workTypes], [availableDays], [timeSlots], [relationshipTypes]
            ] = await Promise.all([
                db.execute(queries.getGenders),
                db.execute(queries.getNationalities),
                db.execute(queries.getIdProofTypes),
                db.execute(queries.getAllStates),
                db.execute(queries.getPreferredLocations),
                db.execute(queries.getServiceTypes),
                db.execute(queries.getWorkTypes),
                db.execute(queries.getAvailableDays),
                db.execute(queries.getTimeSlots),
                db.execute(queries.getRelationshipTypes)
            ]);

            const dropdownData = {
                genders,
                nationalities,
                idProofTypes,
                states,
                preferredLocations,
                serviceTypes,
                workTypes,
                availableDays,
                timeSlots,
                relationshipTypes
            };

            res.json({
                success: true,
                data: dropdownData
            });

        } catch (error) {
            console.error('Error fetching all dropdown data:', error);
            res.status(500).json({
                success: false,
                error: { message: 'Failed to fetch dropdown data' }
            });
        }
    }
}

module.exports = RegistrationController;