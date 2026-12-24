const mongoose = require('mongoose');

const alumniSchema = new mongoose.Schema({
  // 1. Personal Information
  name: { type: String, required: true, trim: true, index: true },
  salutation: { type: String, default: null, trim: true },
  gender: { type: String, enum: ['Male', 'Female', 'Other', '', null], default: null },
  mobile: { type: String, default: null, trim: true, index: true }, // mobile_phone_no
  dob: { type: Date, default: null }, // date_of_birth
  email: { type: String, default: null, lowercase: true, trim: true, index: true }, // email_id
  label: { type: String, default: null }, // Label / Tag
  profileUpdatedOn: { type: Date, default: null }, // profile_updated_on

  // 2. Location & Address Details
  currentLocation: { type: String, default: null }, // current_location
  homeTown: { type: String, default: null }, // home_town
  areaInCityTownLocation: { type: String, default: null }, // area_in_city_town_location
  chapter: { type: String, default: null }, // chapter
  address: {
    correspondenceAddress: { type: String, default: null },
    city: { type: String, default: null },
    state: { type: String, default: null },
    country: { type: String, default: null },
    pincode: { type: String, default: null }
  },

  // 3. Academic Background
  regNo: { type: String, default: null, trim: true, index: true },
  batch: { type: String, default: null, trim: true, index: true }, // end_year / batch
  graduationYear: { type: String, default: null },
  department: { type: String, default: null, trim: true },
  degree: { type: String, default: null },
  educationalCourse: { type: String, default: null }, // educational_course
  educationalInstitute: { type: String, default: null }, // educational_institute
  startYear: { type: String, default: null }, // start_year
  endYear: { type: String, default: null }, // end_year
  higherStudies: { type: String, default: null, trim: true }, // higher_studies

  // 4. Professional Details & Experience
  professional: {
    company: { type: String, default: null },
    position: { type: String, default: null },
    experienceYears: { type: Number, default: null }, // work_experience_years
    skills: { type: [String], default: null }, // professional_skills
    rolesPlayed: { type: String, default: null }, // roles_played
    industriesWorkedIn: { type: String, default: null } // industries_worked_in
  },
  socials: {
    linkedin: { type: String, default: null }, // linkedin_link
    facebook: { type: String, default: null } // facebook_link
  },

  // 5. Engagement & Contribution Preferences
  contributions: {
    mentorStudents: { type: Boolean, default: null }, // would_you_like_to_mentor
    webinarSpeaker: { type: Boolean, default: null }, // would_you_like_to_be_a_volunteer
    scholarships: { type: Boolean, default: null } // contribute_to_scholarships
  },

  // System Tracking & Workflow Attributes
  chamberId: String,
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  assignedAt: { type: Date, default: null },
  lastUpdatedByStudent: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  lastContactedAt: Date,
  contactStatus: { 
    type: String, 
    enum: ['NOT_ATTEMPTED', 'REACHED_COMPLETE', 'REACHED_INCOMPLETE', 'NOT_REACHED'], 
    default: 'NOT_ATTEMPTED',
    index: true
  },
  escalationLevel: {
    type: String,
    enum: ['NONE', 'LEVEL_2_STAFF', 'LEVEL_3_HOD', 'LEVEL_4_CHAMBER_HEAD'],
    default: 'NONE',
    index: true
  },
  verificationStage: {
    type: String,
    enum: ['PENDING_SUBMISSION', 'SUBMITTED_BY_STUDENT', 'REVISION_REQUESTED', 'VERIFIED_BY_BACK_OFFICER', 'VERIFIED_BY_HEAD', 'ADMIN_APPROVED', 'VERIFICATION_REJECTED'],
    default: 'PENDING_SUBMISSION',
    index: true
  },
  originalData: { type: mongoose.Schema.Types.Mixed, default: null },
  approvedAt: Date,
  submittedAt: Date,
  verifiedByBackOfficer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  backOfficerVerificationDate: Date,
  rejectedByBackOfficer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  backOfficerRejectionDate: Date,
  rejectionReason: String,
  backOfficerRemarks: String,
  adminRemarks: [{
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: String,
    message: String,
    createdAt: { type: Date, default: Date.now }
  }],
  callLogs: [{
    timestamp: { type: Date, default: Date.now },
    channel: { type: String, enum: ['CALL', 'WHATSAPP', 'EMAIL'] },
    outcome: { type: String, enum: ['ATTENDED', 'INVALID_NUMBER', 'NOT_CONNECTED', 'SWITCHED_OFF'] },
    remarks: String,
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  }]
}, { timestamps: true });

alumniSchema.index({ verificationStage: 1, contactStatus: 1, updatedAt: -1 });

module.exports = mongoose.models.Alumni || mongoose.model('Alumni', alumniSchema);
