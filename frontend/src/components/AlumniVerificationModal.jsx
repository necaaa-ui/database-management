import React, { useState, useEffect, useMemo } from 'react';
import api from '../services/api';
import { 
  X, User, Phone, Mail, MapPin, Briefcase, GraduationCap, 
  Linkedin, CheckCircle2, AlertCircle, Save, Send, Clock, 
  HeartHandshake, ChevronDown, ChevronUp, Layers, Tag
} from 'lucide-react';

const AlumniVerificationModal = ({ alumniId, isOpen, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [activeTab, setActiveTab] = useState('personal'); // 'personal' | 'location' | 'academics' | 'professional' | 'engagement'

  // Form State initialized defensively with empty strings
  const [formData, setFormData] = useState({
    // 1. Personal Information
    name: '',
    gender: '',
    mobile: '',
    dob: '',
    email: '',
    label: '',
    profileUpdatedOn: '',

    // 2. Location & Address Details
    currentLocation: '',
    homeTown: '',
    correspondenceAddress: '',
    correspondenceCity: '',
    correspondenceState: '',
    correspondenceCountry: '',
    correspondencePincode: '',
    areaInCityTownLocation: '',
    chapter: '',

    // 3. Academic Background
    regNo: '',
    educationalCourse: '',
    educationalInstitute: '',
    department: '',
    startYear: '',
    endYear: '',
    batch: '',
    higherStudies: '',

    // 4. Professional Details & Experience
    company: '',
    position: '',
    workExperienceYears: '',
    skills: '',
    industriesWorkedIn: '',
    rolesPlayed: '',
    linkedin: '',
    facebook: '',

    // 5. Engagement & Outreach Status (null = not yet answered)
    wouldYouLikeToMentor: null,
    wouldYouLikeToBeAVolunteer: null,
    contributeToScholarships: null,
    contactStatus: 'NOT_ATTEMPTED',
    callOutcome: 'ATTENDED',
    verificationRemarks: ''
  });

  const [originalRecord, setOriginalRecord] = useState(null);

  const missingRequiredFields = useMemo(() => {
    const missing = [];
    const hasVal = (v) => v !== null && v !== undefined && String(v).trim().length > 0;
    const isValidEmail = (v) => hasVal(v) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v).trim());

    if (!hasVal(formData.name)) missing.push({ key: 'name', label: 'Alumni Name', tab: 'personal' });
    if (!hasVal(formData.mobile)) missing.push({ key: 'mobile', label: 'Contact Number', tab: 'personal' });
    if (!isValidEmail(formData.email)) missing.push({ key: 'email', label: 'Email ID', tab: 'personal' });

    if (!hasVal(formData.currentLocation)) missing.push({ key: 'currentLocation', label: 'Residence Location', tab: 'location' });
    if (!hasVal(formData.homeTown)) missing.push({ key: 'homeTown', label: 'Home Town', tab: 'location' });
    if (!hasVal(formData.correspondenceAddress)) missing.push({ key: 'correspondenceAddress', label: 'Organization / Correspondence Address', tab: 'location' });

    if (!hasVal(formData.department)) missing.push({ key: 'department', label: 'Branch / Dept', tab: 'academics' });
    if (!hasVal(formData.startYear)) missing.push({ key: 'startYear', label: 'Course Starting Year', tab: 'academics' });
    if (!hasVal(formData.endYear || formData.batch)) missing.push({ key: 'endYear', label: 'Course Completion Year', tab: 'academics' });

    if (!hasVal(formData.company)) missing.push({ key: 'company', label: 'Name of the Organization', tab: 'professional' });
    if (!hasVal(formData.position)) missing.push({ key: 'position', label: 'Designation / Role', tab: 'professional' });
    if (!hasVal(formData.skills)) missing.push({ key: 'skills', label: 'Professional Skills', tab: 'professional' });
    if (!hasVal(formData.linkedin)) missing.push({ key: 'linkedin', label: 'LinkedIn Profile (or Nil)', tab: 'professional' });

    if (typeof formData.wouldYouLikeToBeAVolunteer !== 'boolean') missing.push({ key: 'wouldYouLikeToBeAVolunteer', label: 'Webinar Speaker', tab: 'engagement' });
    if (typeof formData.wouldYouLikeToMentor !== 'boolean') missing.push({ key: 'wouldYouLikeToMentor', label: 'Mentor Student', tab: 'engagement' });
    if (typeof formData.contributeToScholarships !== 'boolean') missing.push({ key: 'contributeToScholarships', label: 'Scholarship Activities', tab: 'engagement' });

    return missing;
  }, [formData]);

  const missingByTab = useMemo(() => {
    const counts = { personal: 0, location: 0, academics: 0, professional: 0, engagement: 0 };
    missingRequiredFields.forEach((f) => {
      counts[f.tab] = (counts[f.tab] || 0) + 1;
    });
    return counts;
  }, [missingRequiredFields]);

  useEffect(() => {
    if (isOpen && alumniId) {
      fetchAlumniRecord();
    }
  }, [isOpen, alumniId]);

  const fetchAlumniRecord = async () => {
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await api.get(`/alumni/${alumniId}`);
      const data = res.data.data;
      setOriginalRecord(data);

      setFormData({
        // 1. Personal Info
        name: data.name || '',
        gender: data.gender || '',
        mobile: data.mobile || '',
        dob: data.dob ? new Date(data.dob).toISOString().split('T')[0] : '',
        email: data.email || '',
        label: data.label || '',
        profileUpdatedOn: data.profileUpdatedOn ? new Date(data.profileUpdatedOn).toLocaleString() : '',

        // 2. Location & Address
        currentLocation: data.currentLocation || '',
        homeTown: data.homeTown || '',
        correspondenceAddress: data.address?.correspondenceAddress || '',
        correspondenceCity: data.address?.city || '',
        correspondenceState: data.address?.state || '',
        correspondenceCountry: data.address?.country || '',
        correspondencePincode: data.address?.pincode || '',
        areaInCityTownLocation: data.areaInCityTownLocation || '',
        chapter: data.chapter || '',

        // 3. Academics
        regNo: data.regNo || '',
        educationalCourse: data.educationalCourse || data.degree || '',
        educationalInstitute: data.educationalInstitute || '',
        department: data.department || '',
        startYear: data.startYear || '',
        endYear: data.endYear || data.batch || '',
        batch: data.batch || data.endYear || '',
        higherStudies: data.higherStudies || data.higher_studies || '',

        // 4. Professional
        company: data.professional?.company || '',
        position: data.professional?.position || '',
        workExperienceYears: data.professional?.experienceYears !== undefined && data.professional?.experienceYears !== null ? String(data.professional.experienceYears) : '',
        skills: Array.isArray(data.professional?.skills) ? data.professional.skills.join(', ') : (data.professional?.skills || ''),
        industriesWorkedIn: data.professional?.industriesWorkedIn || '',
        rolesPlayed: data.professional?.rolesPlayed || '',
        linkedin: data.socials?.linkedin || '',
        facebook: data.socials?.facebook || '',

        // 5. Engagement & Outreach (keep null when unanswered so student must choose Yes/No)
        wouldYouLikeToMentor: typeof data.contributions?.mentorStudents === 'boolean' ? data.contributions.mentorStudents : null,
        wouldYouLikeToBeAVolunteer: typeof data.contributions?.webinarSpeaker === 'boolean' ? data.contributions.webinarSpeaker : null,
        contributeToScholarships: typeof data.contributions?.scholarships === 'boolean' ? data.contributions.scholarships : null,
        contactStatus: data.contactStatus || 'NOT_ATTEMPTED',
        callOutcome: 'ATTENDED',
        verificationRemarks: ''
      });
    } catch (err) {
      console.error('Error fetching alumni record for verification:', err);
      setStatusMessage({ type: 'error', text: err.response?.data?.message || 'Failed to load alumni details.' });
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (submitForVerification = false) => {
    // Form Validation
    if (!formData.name.trim()) {
      setStatusMessage({ type: 'error', text: 'Alumni Name is required' });
      setActiveTab('personal');
      return;
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      setStatusMessage({ type: 'error', text: 'Invalid Email ID format' });
      setActiveTab('personal');
      return;
    }
    if (submitForVerification && missingRequiredFields.length > 0) {
      const firstMissing = missingRequiredFields[0];
      setActiveTab(firstMissing.tab);
      setStatusMessage({
        type: 'error',
        text: `Please fill all required fields before submitting for verification. Missing: ${missingRequiredFields.map(f => f.label).join(', ')}`
      });
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    try {
      const payload = {
        name: formData.name,
        gender: formData.gender,
        mobile: formData.mobile,
        dob: formData.dob,
        email: formData.email,
        label: formData.label,
        currentLocation: formData.currentLocation,
        homeTown: formData.homeTown,
        areaInCityTownLocation: formData.areaInCityTownLocation,
        chapter: formData.chapter,
        address: {
          correspondenceAddress: formData.correspondenceAddress,
          city: formData.correspondenceCity,
          state: formData.correspondenceState,
          country: formData.correspondenceCountry,
          pincode: formData.correspondencePincode
        },
        regNo: formData.regNo,
        educationalCourse: formData.educationalCourse,
        educationalInstitute: formData.educationalInstitute,
        department: formData.department,
        startYear: formData.startYear,
        endYear: formData.endYear || formData.batch,
        batch: formData.batch || formData.endYear,
        higherStudies: formData.higherStudies,
        company: formData.company,
        position: formData.position,
        workExperienceYears: formData.workExperienceYears !== '' && formData.workExperienceYears !== null ? Number(formData.workExperienceYears) : null,
        skills: formData.skills,
        industriesWorkedIn: formData.industriesWorkedIn,
        rolesPlayed: formData.rolesPlayed,
        linkedin: formData.linkedin,
        facebook: formData.facebook,
        wouldYouLikeToMentor: formData.wouldYouLikeToMentor,
        wouldYouLikeToBeAVolunteer: formData.wouldYouLikeToBeAVolunteer,
        contributeToScholarships: formData.contributeToScholarships,
        contactStatus: formData.contactStatus,
        callOutcome: formData.callOutcome,
        verificationRemarks: formData.verificationRemarks,
        submitForVerification
      };

      const response = await api.patch(`/alumni/${alumniId}`, payload);

      setStatusMessage({ 
        type: 'success', 
        text: response.data.message || 'Alumni Master Sheet record updated & saved!' 
      });

      if (onSuccess) onSuccess();

      setTimeout(() => {
        onClose();
      }, 1200);

    } catch (err) {
      console.error('Error updating alumni record:', err);
      setStatusMessage({ 
        type: 'error', 
        text: err.response?.data?.message || 'Failed to update record.' 
      });
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-black/70 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-white dark:bg-[#151D2F] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] my-auto text-slate-900 dark:text-white">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#1E293B]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#7C3AED] dark:text-purple-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#7C3AED] dark:text-purple-400 flex items-center gap-2">
                <span>Alumni Master Sheet Verification & Update</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Pre-filled from Master Sheet — Verify, complete missing details, and submit for Back Officer approval
              </p>
            </div>
          </div>

          <button 
            onClick={onClose} 
            className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white p-1.5 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation Header */}
        <div className="flex flex-wrap border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#1E293B] px-6 gap-2 pt-2">
          <button
            onClick={() => setActiveTab('personal')}
            className={`pb-3 pt-2 text-xs font-bold flex items-center gap-1.5 border-b-2 px-3 transition-all ${
              activeTab === 'personal' ? 'border-[#7C3AED] dark:border-purple-400 text-[#7C3AED] dark:text-purple-400' : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>1. Personal Info</span>
            {missingByTab.personal > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                {missingByTab.personal}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('location')}
            className={`pb-3 pt-2 text-xs font-bold flex items-center gap-1.5 border-b-2 px-3 transition-all ${
              activeTab === 'location' ? 'border-[#7C3AED] dark:border-purple-400 text-[#7C3AED] dark:text-purple-400' : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>2. Location & Address</span>
            {missingByTab.location > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                {missingByTab.location}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('academics')}
            className={`pb-3 pt-2 text-xs font-bold flex items-center gap-1.5 border-b-2 px-3 transition-all ${
              activeTab === 'academics' ? 'border-[#7C3AED] dark:border-purple-400 text-[#7C3AED] dark:text-purple-400' : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>3. Academic Background</span>
            {missingByTab.academics > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                {missingByTab.academics}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('professional')}
            className={`pb-3 pt-2 text-xs font-bold flex items-center gap-1.5 border-b-2 px-3 transition-all ${
              activeTab === 'professional' ? 'border-[#7C3AED] dark:border-purple-400 text-[#7C3AED] dark:text-purple-400' : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>4. Professional Details</span>
            {missingByTab.professional > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                {missingByTab.professional}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('engagement')}
            className={`pb-3 pt-2 text-xs font-bold flex items-center gap-1.5 border-b-2 px-3 transition-all ${
              activeTab === 'engagement' ? 'border-[#7C3AED] dark:border-purple-400 text-[#7C3AED] dark:text-purple-400' : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <HeartHandshake className="w-3.5 h-3.5" />
            <span>5. Engagement & Status</span>
            {missingByTab.engagement > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                {missingByTab.engagement}
              </span>
            )}
          </button>
        </div>

        {/* Modal Body */}
        {loading ? (
          <div className="p-12 text-center text-slate-500 dark:text-slate-400 text-sm flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-[#7C3AED] dark:border-purple-400 border-t-transparent rounded-full animate-spin" />
            <span>Pre-filling record from Master Sheet...</span>
          </div>
        ) : (
          <div className="p-6 overflow-y-auto space-y-5 flex-1 text-slate-900 dark:text-slate-100 bg-[#F8FAFC] dark:bg-[#0B0F19]">
            
            {/* Status Toast */}
            {statusMessage && (
              <div className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800'
              }`}>
                {statusMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" /> : <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />}
                <span>{statusMessage.text}</span>
              </div>
            )}

            {/* Rejection Notice Banner */}
            {originalRecord?.verificationStage === 'VERIFICATION_REJECTED' && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs flex flex-col gap-1 shadow-sm">
                <div className="flex items-center gap-1.5 font-bold text-rose-800 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Verification Rejected by Back Officer</span>
                </div>
                <p className="text-rose-900 dark:text-rose-200 font-medium leading-relaxed">
                  Reason: {originalRecord.rejectionReason || originalRecord.backOfficerRemarks || 'Please verify details again and submit correct information.'}
                </p>
              </div>
            )}

            {/* TAB 1: PERSONAL INFORMATION */}
            {activeTab === 'personal' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-white dark:bg-[#151D2F] p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs shadow-sm">
                  <span className="text-slate-600 dark:text-slate-400 font-semibold">Master Sheet Attribute Status:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-mono text-[11px]">
                    Profile Updated On: <strong className="text-[#7C3AED] dark:text-purple-400">{formData.profileUpdatedOn || 'Initial Import'}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Alumni Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => handleInputChange('name', e.target.value)}
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Gender</label>
                    <select
                      value={formData.gender}
                      onChange={(e) => handleInputChange('gender', e.target.value)}
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED] cursor-pointer"
                    >
                      <option value="" className="dark:bg-[#1E293B]">Select Gender</option>
                      <option value="Male" className="dark:bg-[#1E293B]">Male</option>
                      <option value="Female" className="dark:bg-[#1E293B]">Female</option>
                      <option value="Other" className="dark:bg-[#1E293B]">Other</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Contact Number *</label>
                    <input
                      type="text"
                      required
                      value={formData.mobile}
                      onChange={(e) => handleInputChange('mobile', e.target.value)}
                      placeholder="e.g. 9876543210"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={formData.dob}
                      onChange={(e) => handleInputChange('dob', e.target.value)}
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Email ID *</label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => handleInputChange('email', e.target.value)}
                      placeholder="alumni@example.com"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Label / Tag</label>
                    <input
                      type="text"
                      value={formData.label}
                      onChange={(e) => handleInputChange('label', e.target.value)}
                      placeholder="e.g. BE 1996, CSE"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: LOCATION & ADDRESS DETAILS */}
            {activeTab === 'location' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Residence Location *</label>
                    <input
                      type="text"
                      required
                      value={formData.currentLocation}
                      onChange={(e) => handleInputChange('currentLocation', e.target.value)}
                      placeholder="e.g. Bangalore, Karnataka"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Home Town *</label>
                    <input
                      type="text"
                      required
                      value={formData.homeTown}
                      onChange={(e) => handleInputChange('homeTown', e.target.value)}
                      placeholder="e.g. Madurai"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Area in City/Town/Location</label>
                    <input
                      type="text"
                      value={formData.areaInCityTownLocation}
                      onChange={(e) => handleInputChange('areaInCityTownLocation', e.target.value)}
                      placeholder="e.g. HSR Layout Sector 1"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Alumni Chapter</label>
                    <input
                      type="text"
                      value={formData.chapter}
                      onChange={(e) => handleInputChange('chapter', e.target.value)}
                      placeholder="e.g. Bangalore Chapter"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Organization / Correspondence Address *</label>
                    <input
                      type="text"
                      required
                      value={formData.correspondenceAddress}
                      onChange={(e) => handleInputChange('correspondenceAddress', e.target.value)}
                      placeholder="Organization or postal street address..."
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Correspondence City</label>
                    <input
                      type="text"
                      value={formData.correspondenceCity}
                      onChange={(e) => handleInputChange('correspondenceCity', e.target.value)}
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Correspondence State</label>
                    <input
                      type="text"
                      value={formData.correspondenceState}
                      onChange={(e) => handleInputChange('correspondenceState', e.target.value)}
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Correspondence Pincode</label>
                    <input
                      type="text"
                      value={formData.correspondencePincode}
                      onChange={(e) => handleInputChange('correspondencePincode', e.target.value)}
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: ACADEMIC BACKGROUND */}
            {activeTab === 'academics' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Educational Course / Degree</label>
                    <input
                      type="text"
                      value={formData.educationalCourse}
                      onChange={(e) => handleInputChange('educationalCourse', e.target.value)}
                      placeholder="e.g. B.Tech Computer Science"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Educational Institute</label>
                    <input
                      type="text"
                      value={formData.educationalInstitute}
                      onChange={(e) => handleInputChange('educationalInstitute', e.target.value)}
                      placeholder="e.g. College of Engineering"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Branch / Dept *</label>
                    <select
                      value={formData.department}
                      onChange={(e) => handleInputChange('department', e.target.value)}
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED] cursor-pointer"
                    >
                      <option value="" className="dark:bg-[#1E293B]">Select Branch / Dept</option>
                      <option value="CSE" className="dark:bg-[#1E293B]">CSE</option>
                      <option value="IT" className="dark:bg-[#1E293B]">IT</option>
                      <option value="ECE" className="dark:bg-[#1E293B]">ECE</option>
                      <option value="EEE" className="dark:bg-[#1E293B]">EEE</option>
                      <option value="MECH" className="dark:bg-[#1E293B]">MECH</option>
                      <option value="CIVIL" className="dark:bg-[#1E293B]">CIVIL</option>
                      <option value="AIDS" className="dark:bg-[#1E293B]">AIDS</option>
                      <option value="OTHER" className="dark:bg-[#1E293B]">OTHER</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Course Starting Year *</label>
                    <input
                      type="text"
                      required
                      value={formData.startYear}
                      onChange={(e) => handleInputChange('startYear', e.target.value)}
                      placeholder="e.g. 2015"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Course Completion Year *</label>
                    <input
                      type="text"
                      required
                      value={formData.endYear}
                      onChange={(e) => {
                        handleInputChange('endYear', e.target.value);
                        handleInputChange('batch', e.target.value);
                      }}
                      placeholder="e.g. 2019"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Higher Studies (PG / Masters)</label>
                    <input
                      type="text"
                      value={formData.higherStudies}
                      onChange={(e) => handleInputChange('higherStudies', e.target.value)}
                      placeholder="e.g. M.Tech, MBA, MS"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: PROFESSIONAL DETAILS & EXPERIENCE */}
            {activeTab === 'professional' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Name of the Organization *</label>
                    <input
                      type="text"
                      required
                      value={formData.company}
                      onChange={(e) => handleInputChange('company', e.target.value)}
                      placeholder="e.g. Microsoft, Infosys"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Designation / Role *</label>
                    <input
                      type="text"
                      required
                      value={formData.position}
                      onChange={(e) => handleInputChange('position', e.target.value)}
                      placeholder="e.g. VP Engineering"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Work Experience (in years)</label>
                    <input
                      type="number"
                      value={formData.workExperienceYears}
                      onChange={(e) => handleInputChange('workExperienceYears', e.target.value)}
                      placeholder="e.g. 10"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Industries Worked In</label>
                    <input
                      type="text"
                      value={formData.industriesWorkedIn}
                      onChange={(e) => handleInputChange('industriesWorkedIn', e.target.value)}
                      placeholder="e.g. FinTech, Cloud Computing"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Roles Played</label>
                    <input
                      type="text"
                      value={formData.rolesPlayed}
                      onChange={(e) => handleInputChange('rolesPlayed', e.target.value)}
                      placeholder="e.g. Tech Lead, Product Owner"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Professional Skills *</label>
                    <input
                      type="text"
                      required
                      value={formData.skills}
                      onChange={(e) => handleInputChange('skills', e.target.value)}
                      placeholder="e.g. React, Node.js, Python"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">LinkedIn Profile * (provide Nil if no LinkedIn profile)</label>
                    <input
                      type="text"
                      required
                      value={formData.linkedin}
                      onChange={(e) => handleInputChange('linkedin', e.target.value)}
                      placeholder="https://linkedin.com/in/username or Nil"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Facebook Link</label>
                    <input
                      type="text"
                      value={formData.facebook}
                      onChange={(e) => handleInputChange('facebook', e.target.value)}
                      placeholder="https://facebook.com/username"
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: ENGAGEMENT PREFERENCES & OUTREACH STATUS */}
            {activeTab === 'engagement' && (
              <div className="space-y-4">
                
                {/* Engagement Preferences (Explicit Required Yes/No Selection) */}
                <div className="bg-white dark:bg-[#151D2F] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
                  <h4 className="text-xs font-bold text-[#7C3AED] dark:text-purple-400 uppercase tracking-wider">
                    Contribution & Engagement Preferences *
                  </h4>

                  <div className="space-y-2.5 text-xs">
                    {[
                      {
                        field: 'wouldYouLikeToBeAVolunteer',
                        label: 'Would you like to be a Webinar Speaker? *',
                        value: formData.wouldYouLikeToBeAVolunteer
                      },
                      {
                        field: 'wouldYouLikeToMentor',
                        label: 'Would you like to Mentor the Student? *',
                        value: formData.wouldYouLikeToMentor
                      },
                      {
                        field: 'contributeToScholarships',
                        label: 'Do you need to know more about the Scholarship Activities? *',
                        value: formData.contributeToScholarships
                      }
                    ].map((item) => (
                      <div
                        key={item.field}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700"
                      >
                        <span className="text-slate-800 dark:text-slate-200 font-semibold">{item.label}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleInputChange(item.field, true)}
                            className={`px-3.5 py-1 rounded-lg font-bold border transition-all ${
                              item.value === true
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:border-emerald-500'
                            }`}
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => handleInputChange(item.field, false)}
                            className={`px-3.5 py-1 rounded-lg font-bold border transition-all ${
                              item.value === false
                                ? 'bg-slate-700 dark:bg-slate-600 text-white border-slate-700 dark:border-slate-500 shadow-sm'
                                : 'bg-white dark:bg-[#1E293B] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600 hover:border-slate-500'
                            }`}
                          >
                            No
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Outreach & Call Verification Controls */}
                <div className="bg-white dark:bg-[#151D2F] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-sm">
                  <h4 className="text-xs font-bold text-[#7C3AED] dark:text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#7C3AED] dark:text-purple-400" />
                    <span>Outreach Status & Verification Remarks</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Outreach Status *</label>
                      <select
                        value={formData.contactStatus}
                        onChange={(e) => handleInputChange('contactStatus', e.target.value)}
                        className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED] cursor-pointer"
                      >
                        <option value="REACHED_COMPLETE" className="dark:bg-[#1E293B]">Reached & Fully Verified (Complete)</option>
                        <option value="REACHED_INCOMPLETE" className="dark:bg-[#1E293B]">Reached (Partial Details Received)</option>
                        <option value="NOT_REACHED" className="dark:bg-[#1E293B]">Not Reached (Tried Calling)</option>
                        <option value="NOT_ATTEMPTED" className="dark:bg-[#1E293B]">Not Attempted Yet</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Call Outcome</label>
                      <select
                        value={formData.callOutcome}
                        onChange={(e) => handleInputChange('callOutcome', e.target.value)}
                        className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED] cursor-pointer"
                      >
                        <option value="ATTENDED" className="dark:bg-[#1E293B]">Attended & Verified</option>
                        <option value="NOT_CONNECTED" className="dark:bg-[#1E293B]">Ring No Answer / Not Connected</option>
                        <option value="SWITCHED_OFF" className="dark:bg-[#1E293B]">Switched Off / Out of Reach</option>
                        <option value="INVALID_NUMBER" className="dark:bg-[#1E293B]">Invalid / Wrong Number</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Verification Remarks / Audit Notes</label>
                    <textarea
                      rows={2}
                      value={formData.verificationRemarks}
                      onChange={(e) => handleInputChange('verificationRemarks', e.target.value)}
                      placeholder="Record call summary, new details verified, or callback notes..."
                      className="w-full bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED]"
                    />
                  </div>
                </div>

              </div>
            )}

          </div>
        )}

        {/* Required Fields Readiness Bar */}
        {!loading && missingRequiredFields.length > 0 && (
          <div className="px-6 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-t border-amber-200 dark:border-amber-800/70 text-[11px] flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-amber-900 dark:text-amber-300 mr-1">
              Missing required ({missingRequiredFields.length}) to submit for verification:
            </span>
            {missingRequiredFields.map((field) => (
              <button
                key={field.key}
                type="button"
                onClick={() => setActiveTab(field.tab)}
                className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
              >
                {field.label}
              </button>
            ))}
          </div>
        )}

        {/* Modal Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#1E293B] gap-3">
          <div className="text-xs text-slate-600 dark:text-slate-400">
            {originalRecord?.lastUpdatedByStudent && (
              <span>Last updated by coordinator on {new Date(originalRecord.updatedAt).toLocaleDateString()}</span>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              disabled={saving || loading}
              className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-[#7C3AED] dark:text-purple-400 bg-white dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl border border-slate-300 dark:border-slate-700 transition-all disabled:opacity-50 shadow-sm"
            >
              <Save className="w-4 h-4 text-[#7C3AED] dark:text-purple-400" />
              <span>Save Progress</span>
            </button>

            <button
              type="button"
              onClick={() => handleSubmit(true)}
              disabled={saving || loading || missingRequiredFields.length > 0}
              title={
                missingRequiredFields.length > 0
                  ? `Complete required fields first: ${missingRequiredFields.map(f => f.label).join(', ')}`
                  : 'Submit complete record for Back Officer verification'
              }
              className="flex items-center justify-center gap-2 px-5 py-2 text-xs font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] rounded-xl shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Verify & Submit to Back Officer</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default AlumniVerificationModal;
