// queries/registration_queries.js

// ====== SESSION MANAGEMENT QUERIES ======

// Create new registration session
const createRegistrationSession = `
  INSERT INTO user_registrations (session_token, current_step, created_at)
  VALUES (?, 1, CURRENT_TIMESTAMP)
`;

// Get registration by session token
const getRegistrationBySession = `
  SELECT * FROM user_registrations 
  WHERE session_token = ?
`;

// Update registration step
const updateRegistrationStep = `
  UPDATE user_registrations 
  SET current_step = ?, updated_at = CURRENT_TIMESTAMP
  WHERE session_token = ?
`;

// Complete registration
const completeRegistration = `
  UPDATE user_registrations 
  SET is_completed = TRUE, completed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
  WHERE session_token = ?
`;

// ====== STEP 1: PERSONAL INFORMATION QUERIES ======

// Insert/Update personal information (matching actual table structure)
const insertPersonalInfo = `
  INSERT INTO personal_information (
    registration_id, date_of_birth, gender_id, profile_photo, nationality_id,
    languages_known, id_proof_type_id, id_proof_number, id_proof_document
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    date_of_birth = VALUES(date_of_birth),
    gender_id = VALUES(gender_id),
    profile_photo = VALUES(profile_photo),
    nationality_id = VALUES(nationality_id),
    languages_known = VALUES(languages_known),
    id_proof_type_id = VALUES(id_proof_type_id),
    id_proof_number = VALUES(id_proof_number),
    id_proof_document = VALUES(id_proof_document),
    updated_at = CURRENT_TIMESTAMP
`;

// Get personal information with related data (matching actual table structure)
const getPersonalInfo = `
  SELECT 
    pi.*,
    g.gender_name,
    n.nationality_name,
    ipt.proof_type_name
  FROM personal_information pi
  LEFT JOIN genders g ON pi.gender_id = g.gender_id
  LEFT JOIN nationalities n ON pi.nationality_id = n.nationality_id
  LEFT JOIN id_proof_types ipt ON pi.id_proof_type_id = ipt.id_proof_type_id
  WHERE pi.registration_id = ?
`;

// ====== STEP 2: CONTACT & ADDRESS QUERIES ======

// Insert/Update contact and address details (matching actual table structure)
const insertContactAddress = `
  INSERT INTO contact_address_details (
    registration_id, current_address, permanent_address, city, state_id, 
    pincode, preferred_location_id
  ) VALUES (?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    current_address = VALUES(current_address),
    permanent_address = VALUES(permanent_address),
    city = VALUES(city),
    state_id = VALUES(state_id),
    pincode = VALUES(pincode),
    preferred_location_id = VALUES(preferred_location_id),
    updated_at = CURRENT_TIMESTAMP
`;

// Get contact and address details (matching actual table structure)
const getContactAddress = `
  SELECT 
    cad.*,
    s.state_name,
    pl.location_name
  FROM contact_address_details cad
  LEFT JOIN states s ON cad.state_id = s.state_id
  LEFT JOIN preferred_locations pl ON cad.preferred_location_id = pl.location_id
  WHERE cad.registration_id = ?
`;

// ====== STEP 3: SERVICE INFORMATION QUERIES ======

// Insert/Update service information
const insertServiceInfo = `
  INSERT INTO service_information (
    registration_id, service_type_ids, work_type_ids, experience_years,
    available_day_ids, time_slot_ids, hourly_rate, service_description, service_image
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    service_type_ids = VALUES(service_type_ids),
    work_type_ids = VALUES(work_type_ids),
    experience_years = VALUES(experience_years),
    available_day_ids = VALUES(available_day_ids),
    time_slot_ids = VALUES(time_slot_ids),
    hourly_rate = VALUES(hourly_rate),
    service_description = VALUES(service_description),
    service_image = VALUES(service_image),
    updated_at = CURRENT_TIMESTAMP
`;

// Get service information
const getServiceInfo = `
  SELECT * FROM service_information
  WHERE registration_id = ?
`;

// ====== STEP 4: BACKGROUND & REFERENCE QUERIES ======

// Insert/Update background and reference check (correct table name)
// const insertBackgroundCheck = `
//   INSERT INTO background_reference_check (
//     registration_id, has_police_verification, police_verification_document, criminal_record_details
//   ) VALUES (?, ?, ?, ?)
//   ON DUPLICATE KEY UPDATE
//     has_police_verification = VALUES(has_police_verification),
//     police_verification_document = VALUES(police_verification_document),
//     criminal_record_details = VALUES(criminal_record_details),
//     updated_at = CURRENT_TIMESTAMP
// `;

const insertBackgroundCheck = `
  INSERT INTO background_reference_check (
    registration_id, 
    police_verification_done, 
    police_verification_document, 
    has_police_verification,
    criminal_record_details,
    reference1_name,
    reference1_contact,
    reference1_relationship_id,
    reference2_name,
    reference2_contact,
    reference2_relationship_id
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    police_verification_done = VALUES(police_verification_done),
    police_verification_document = VALUES(police_verification_document),
    has_police_verification = VALUES(has_police_verification),
    criminal_record_details = VALUES(criminal_record_details),
    reference1_name = VALUES(reference1_name),
    reference1_contact = VALUES(reference1_contact),
    reference1_relationship_id = VALUES(reference1_relationship_id),
    reference2_name = VALUES(reference2_name),
    reference2_contact = VALUES(reference2_contact),
    reference2_relationship_id = VALUES(reference2_relationship_id),
    updated_at = CURRENT_TIMESTAMP
`;

// Get background check (correct table name)
// const getBackgroundCheck = `
//   SELECT * FROM background_reference_check 
//   WHERE registration_id = ?
// `;
const getBackgroundCheck = `
  SELECT 
    brc.*,
    rt1.relationship_name as reference1_relationship_name,
    rt2.relationship_name as reference2_relationship_name
  FROM background_reference_check brc
  LEFT JOIN relationship_types rt1 ON brc.reference1_relationship_id = rt1.relationship_id
  LEFT JOIN relationship_types rt2 ON brc.reference2_relationship_id = rt2.relationship_id
  WHERE brc.registration_id = ?
`;
// ====== STEP 5: DOCUMENT UPLOADS QUERIES ======

// Insert/Update document uploads (matching actual table structure)
const insertDocumentUploads = `
  INSERT INTO document_uploads (
    registration_id, resume_bio_data, driving_license, experience_certificates
  ) VALUES (?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    resume_bio_data = VALUES(resume_bio_data),
    driving_license = VALUES(driving_license),
    experience_certificates = VALUES(experience_certificates),
    updated_at = CURRENT_TIMESTAMP
`;

// Get document uploads
const getDocumentUploads = `
  SELECT * FROM document_uploads 
  WHERE registration_id = ?
`;

// ====== STEP 6: ACCOUNT INFORMATION QUERIES ======

// Insert/Update account information
const insertAccountInfo = `
  INSERT INTO account_information (
    registration_id, full_name, email_address, mobile_number, password_hash,
    bank_account_holder_name, account_number, ifsc_code, cancelled_cheque_passbook,
    terms_accepted, information_confirmed
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON DUPLICATE KEY UPDATE
    full_name = VALUES(full_name),
    email_address = VALUES(email_address),
    mobile_number = VALUES(mobile_number),
    password_hash = VALUES(password_hash),
    bank_account_holder_name = VALUES(bank_account_holder_name),
    account_number = VALUES(account_number),
    ifsc_code = VALUES(ifsc_code),
    cancelled_cheque_passbook = VALUES(cancelled_cheque_passbook),
    terms_accepted = VALUES(terms_accepted),
    information_confirmed = VALUES(information_confirmed),
    updated_at = CURRENT_TIMESTAMP
`;

// Get account information (without password)
const getAccountInfo = `
  SELECT 
    account_id, registration_id, full_name, email_address, mobile_number,
    bank_account_holder_name, account_number, ifsc_code, cancelled_cheque_passbook,
    terms_accepted, information_confirmed, email_verified, mobile_verified,
    created_at, updated_at
  FROM account_information 
  WHERE registration_id = ?
`;

// Check if email exists (excluding current registration)
const checkEmailExists = `
  SELECT account_id FROM account_information 
  WHERE email_address = ? AND registration_id != ?
`;

// Check if mobile exists (excluding current registration)
const checkMobileExists = `
  SELECT account_id FROM account_information 
  WHERE mobile_number = ? AND registration_id != ?
`;

// Check if email exists (for new registrations)
const checkEmailExistsSimple = `
  SELECT account_id FROM account_information 
  WHERE email_address = ?
`;

// Check if mobile exists (for new registrations)
const checkMobileExistsSimple = `
  SELECT account_id FROM account_information 
  WHERE mobile_number = ?
`;

// ====== COMPLETE REGISTRATION DATA QUERY ======

// Get complete registration data across all steps
const getCompleteRegistrationData = `
  SELECT 
    ur.registration_id,
    ur.session_token,
    ur.current_step,
    ur.is_completed,
    ur.created_at as registration_created_at,
    ur.completed_at,
    
    -- Personal Information
    pi.full_name as pi_full_name,
    pi.date_of_birth,
    pi.profile_photo,
    pi.id_proof_number,
    pi.id_proof_document,
    pi.address,
    pi.pin_code,
    pi.nearest_landmark,
    g.gender_name,
    n.nationality_name,
    ipt.proof_type_name,
    s.state_name,
    
    -- Contact & Address
    cad.contact_number,
    cad.whatsapp_number,
    cad.email_address as cad_email,
    cad.emergency_contact_name,
    cad.emergency_contact_number,
    cad.preferred_location_ids,
    rt.relationship_name,
    
    -- Service Information
    si.service_type_ids,
    si.work_type_ids,
    si.experience_years,
    si.available_day_ids,
    si.time_slot_ids,
    si.hourly_rate,
    si.service_description,
    si.service_image,
    
    -- Background Check
    brc.has_police_verification,
    brc.police_verification_document,
    brc.criminal_record_details,
    
    -- Document Uploads
    du.additional_documents,
    
    -- Account Information
    ai.full_name as ai_full_name,
    ai.email_address as ai_email,
    ai.mobile_number,
    ai.bank_account_holder_name,
    ai.account_number,
    ai.ifsc_code,
    ai.cancelled_cheque_passbook,
    ai.terms_accepted,
    ai.information_confirmed,
    ai.email_verified,
    ai.mobile_verified
    
  FROM user_registrations ur
  LEFT JOIN personal_information pi ON ur.registration_id = pi.registration_id
  LEFT JOIN genders g ON pi.gender_id = g.gender_id
  LEFT JOIN nationalities n ON pi.nationality_id = n.nationality_id
  LEFT JOIN id_proof_types ipt ON pi.id_proof_type_id = ipt.id_proof_type_id
  LEFT JOIN states s ON pi.state_id = s.state_id
  LEFT JOIN contact_address_details cad ON ur.registration_id = cad.registration_id
  LEFT JOIN relationship_types rt ON cad.relationship_type_id = rt.relationship_id
  LEFT JOIN service_information si ON ur.registration_id = si.registration_id
  LEFT JOIN background_reference_check brc ON ur.registration_id = brc.registration_id
  LEFT JOIN document_uploads du ON ur.registration_id = du.registration_id
  LEFT JOIN account_information ai ON ur.registration_id = ai.registration_id
  WHERE ur.session_token = ?
`;

// ====== ADDITIONAL UTILITY QUERIES ======

// Get registration progress summary
const getRegistrationProgress = `
  SELECT 
    ur.registration_id,
    ur.session_token,
    ur.current_step,
    ur.is_completed,
    CASE WHEN pi.registration_id IS NOT NULL THEN 1 ELSE 0 END as step1_completed,
    CASE WHEN cad.registration_id IS NOT NULL THEN 1 ELSE 0 END as step2_completed,
    CASE WHEN si.registration_id IS NOT NULL THEN 1 ELSE 0 END as step3_completed,
    CASE WHEN brc.registration_id IS NOT NULL THEN 1 ELSE 0 END as step4_completed,
    CASE WHEN du.registration_id IS NOT NULL THEN 1 ELSE 0 END as step5_completed,
    CASE WHEN ai.registration_id IS NOT NULL THEN 1 ELSE 0 END as step6_completed
  FROM user_registrations ur
  LEFT JOIN personal_information pi ON ur.registration_id = pi.registration_id
  LEFT JOIN contact_address_details cad ON ur.registration_id = cad.registration_id
  LEFT JOIN service_information si ON ur.registration_id = si.registration_id
  LEFT JOIN background_reference_check brc ON ur.registration_id = brc.registration_id
  LEFT JOIN document_uploads du ON ur.registration_id = du.registration_id
  LEFT JOIN account_information ai ON ur.registration_id = ai.registration_id
  WHERE ur.session_token = ?
`;

// Delete registration session and all related data
const deleteRegistrationSession = `
  DELETE FROM user_registrations WHERE session_token = ?
`;

// Get incomplete registrations (for cleanup)
const getIncompleteRegistrations = `
  SELECT registration_id, session_token, created_at
  FROM user_registrations
  WHERE is_completed = FALSE 
  AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)
`;

// Update session token expiry/cleanup
const cleanupOldSessions = `
  DELETE FROM user_registrations
  WHERE is_completed = FALSE 
  AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)
`;

// Get user by email for login (separate from registration)
const getUserByEmail = `
  SELECT 
    ai.account_id,
    ai.registration_id,
    ai.full_name,
    ai.email_address,
    ai.mobile_number,
    ai.password_hash,
    ai.email_verified,
    ai.mobile_verified,
    ur.is_completed
  FROM account_information ai
  JOIN user_registrations ur ON ai.registration_id = ur.registration_id
  WHERE ai.email_address = ? AND ur.is_completed = TRUE
`;

// Get user by mobile for login (separate from registration)
const getUserByMobile = `
  SELECT 
    ai.account_id,
    ai.registration_id,
    ai.full_name,
    ai.email_address,
    ai.mobile_number,
    ai.password_hash,
    ai.email_verified,
    ai.mobile_verified,
    ur.is_completed
  FROM account_information ai
  JOIN user_registrations ur ON ai.registration_id = ur.registration_id
  WHERE ai.mobile_number = ? AND ur.is_completed = TRUE
`;

// Get cities by state
const getCitiesByState = `SELECT city_id, city_name FROM cities WHERE state_id = ? AND status = 'Active' ORDER BY city_name`;

// Get districts by state  
const getDistrictsByState = `SELECT district_id, district_name FROM districts WHERE state_id = ? AND status = 'Active' ORDER BY district_name`;

// ====== DROPDOWN QUERIES (for registration context) ======

const getGenders = `SELECT gender_id, gender_name FROM genders WHERE status = 'Active' ORDER BY gender_name`;
const getNationalities = `SELECT nationality_id, nationality_name FROM nationalities WHERE status = 'Active' ORDER BY nationality_name`;
const getIdProofTypes = `SELECT id_proof_type_id, proof_type_name FROM id_proof_types WHERE status = 'Active' ORDER BY proof_type_name`;
const getAllStates = `SELECT state_id, state_name, state_code FROM states WHERE status = 'Active' ORDER BY state_name`;
const getPreferredLocations = `SELECT location_id, location_name FROM preferred_locations WHERE status = 'Active' ORDER BY location_name`;
const getServiceTypes = `SELECT service_id, service_name, service_description FROM service_types WHERE status = 'Active' ORDER BY service_name`;
const getWorkTypes = `SELECT work_type_id, work_type_name, work_type_description FROM work_types WHERE status = 'Active' ORDER BY work_type_name`;
const getAvailableDays = `SELECT day_id, day_name FROM available_days WHERE status = 'Active' ORDER BY FIELD(day_name, 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday')`;
const getTimeSlots = `SELECT slot_id, slot_name, start_time, end_time FROM time_slots WHERE status = 'Active' ORDER BY start_time`;
const getRelationshipTypes = `SELECT relationship_id, relationship_name FROM relationship_types WHERE status = 'Active' ORDER BY relationship_name`;

// Export all queries
module.exports = {
  // Session management
  createRegistrationSession,
  getRegistrationBySession,
  updateRegistrationStep,
  completeRegistration,
  
  // Personal Information (Step 1)
  insertPersonalInfo,
  getPersonalInfo,
  
  // Contact & Address (Step 2)
  insertContactAddress,
  getContactAddress,
  
  // Service Information (Step 3)
  insertServiceInfo,
  getServiceInfo,
  
  // Background Check (Step 4)
  insertBackgroundCheck,
  getBackgroundCheck,
  
  // Document Uploads (Step 5)
  insertDocumentUploads,
  getDocumentUploads,
  
  // Account Information (Step 6)
  insertAccountInfo,
  getAccountInfo,
  checkEmailExists,
  checkMobileExists,
  checkEmailExistsSimple,
  checkMobileExistsSimple,
  
  // Complete data and utilities
  getCompleteRegistrationData,
  getRegistrationProgress,
  deleteRegistrationSession,
  getIncompleteRegistrations,
  cleanupOldSessions,
  
  // User authentication (post-registration)
  getUserByEmail,
  getUserByMobile,
  
  // Dropdown queries
  getGenders,
  getNationalities,
  getIdProofTypes,
  getAllStates,
  getCitiesByState,
  getDistrictsByState,
  getPreferredLocations,
  getServiceTypes,
  getWorkTypes,
  getAvailableDays,
  getTimeSlots,
  getRelationshipTypes
};