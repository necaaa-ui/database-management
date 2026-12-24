const XLSX = require('xlsx');
const Alumni = require('../models/Alumni');
const { HEADER_ALIASES } = require('../utils/excelParser');

// The importer accepts aliases in any order. Use its declaration order for exports.
const labels = {
  name: 'Alumni Name', regNo: 'Reg No', mobile: 'Mobile No', email: 'Email ID',
  dob: 'Date of Birth', linkedinLink: 'LinkedIn URL', facebookLink: 'Facebook URL',
  areaInCityTownLocation: 'Area in City/Town/Location', workExperienceYears: 'Work Experience in Years'
};
const paths = {
  company: 'professional.company', designation: 'professional.position',
  correspondenceAddress: 'address.correspondenceAddress', correspondenceCity: 'address.city',
  correspondenceState: 'address.state', correspondenceCountry: 'address.country',
  correspondencePincode: 'address.pincode', workExperienceYears: 'professional.experienceYears',
  professionalSkills: 'professional.skills', industriesWorkedIn: 'professional.industriesWorkedIn',
  rolesPlayed: 'professional.rolesPlayed', linkedinLink: 'socials.linkedin', facebookLink: 'socials.facebook',
  mentor: 'contributions.mentorStudents', volunteer: 'contributions.webinarSpeaker',
  scholarships: 'contributions.scholarships', remarks: 'backOfficerRemarks'
};
const columns = Object.keys(HEADER_ALIASES).map(key => ({
  header: labels[key] || key[0].toUpperCase() + key.slice(1).replace(/[A-Z]/g, ' $&'),
  path: paths[key] || key
}));

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !isNaN(date) && date.toISOString().slice(0, 10) === value;
}

function cell(value, format) {
  if (value == null) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) value = value.join(', ');
  // XLSX strings are typed. CSV readers may evaluate formula-like text.
  if (format === 'csv' && typeof value === 'string' && /^\s*[=+@-]/.test(value)) return "'" + value;
  return value;
}

module.exports = async function exportVerifiedAlumni(req, res, next) {
  const { fromDate, toDate, format = 'xlsx' } = req.query;
  if (!validDate(fromDate) || !validDate(toDate) || fromDate > toDate || !['xlsx','csv'].includes(format)) {
    return res.status(400).json({ success: false, message: 'Select a valid date range (YYYY-MM-DD) and XLSX or CSV format.' });
  }
  try {
    const records = await Alumni.aggregate([
      { $match: { verificationStage: 'ADMIN_APPROVED' } },
      { $set: { approvalTime: { $ifNull: ['$approvedAt', '$updatedAt'] } } },
      { $match: { approvalTime: {
        $gte: new Date(fromDate + 'T00:00:00.000+05:30'),
        $lte: new Date(toDate + 'T23:59:59.999+05:30')
      } } },
      { $sort: { approvalTime: 1, _id: 1 } },
      { $project: { _id: 0, ...Object.fromEntries(columns.map(({ path }) => [path, 1])) } }
    ]).allowDiskUse(true);
    if (!records.length) return res.status(404).json({
      success: false, message: 'No verified alumni records found for the selected date range.'
    });

    const rows = records.map(record => Object.fromEntries(columns.map(({ header, path }) => [
      header, cell(path.split('.').reduce((obj, key) => obj?.[key], record), format)
    ])));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), 'Verified Alumni');
    const buffer = XLSX.write(book, { type: 'buffer', bookType: format });
    res.set({
      'Content-Type': format === 'csv' ? 'text/csv; charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="verified-alumni_' + fromDate + '_to_' + toDate + '.' + format + '"',
      'Cache-Control': 'private, no-store',
      'X-Export-Count': String(rows.length)
    });
    res.send(buffer);
  } catch (error) {
    next(error);
  }
};
