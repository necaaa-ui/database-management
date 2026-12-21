const XLSX = require('xlsx');

const PLACEHOLDER_NAMES = new Set(['dataset info', 'n/a', 'na', 'null', 'undefined', 'unknown']);

/**
 * Normalizes a spreadsheet column header by stripping whitespace,
 * punctuation, underscores, and case differences.
 */
const normalizeHeader = (header) => {
  return String(header || '').toLowerCase().replace(/[^a-z0-9]/g, '');
};

/**
 * Canonical header alias table (values must already be normalized via normalizeHeader).
 * Exact alias lookup prevents substring false-positives (e.g. "datasetname" matching "name").
 */
const HEADER_ALIASES = {
  name: ['name', 'alumniname', 'fullname', 'studentname', 'candidatename', 'membername'],
  salutation: ['salutation', 'title', 'prefix'],
  regNo: ['regno', 'registerno', 'registernumber', 'rollno', 'rollnumber', 'usn'],
  mobile: [
    'phone', 'phoneno', 'phonenumber', 'mobile', 'mobileno', 'mobilenumber',
    'mobilephoneno', 'contact', 'contactno', 'contactnumber', 'whatsapp', 'whatsappno'
  ],
  email: ['email', 'emailid', 'emailaddress', 'mail', 'personalemail', 'officialemail'],
  batch: [
    'batch', 'year', 'passoutyear', 'yearofpassing', 'graduationyear',
    'passedout', 'endyear', 'passingyear', 'batchyear'
  ],
  department: ['department', 'dept', 'branch', 'stream'],
  company: ['company', 'organization', 'organisation', 'employer', 'workplace', 'currentcompany', 'companyname'],
  designation: ['designation', 'role', 'jobtitle', 'position', 'currentposition'],
  currentLocation: ['location', 'city', 'currentlocation', 'address', 'place', 'currentcity'],
  higherStudies: ['higherstudies', 'postgraduation', 'pg', 'masters', 'highereducation'],

  // Optional extended CRM columns
  gender: ['gender', 'sex'],
  dob: ['dateofbirth', 'dob', 'birthdate'],
  label: ['label', 'tag', 'category'],
  profileUpdatedOn: ['profileupdatedon', 'updatedon'],
  homeTown: ['hometown', 'nativeplace'],
  areaInCityTownLocation: ['areaincitytownlocation', 'area'],
  chapter: ['chapter', 'alumnichapter'],
  correspondenceAddress: ['correspondenceaddress', 'permanentaddress'],
  correspondenceCity: ['correspondencecity'],
  correspondenceState: ['correspondencestate', 'state'],
  correspondenceCountry: ['correspondencecountry', 'country'],
  correspondencePincode: ['correspondencepincode', 'pincode', 'zipcode'],
  educationalCourse: ['educationalcourse', 'degree', 'course'],
  educationalInstitute: ['educationalinstitute', 'college', 'institute'],
  startYear: ['startyear', 'admissionyear'],
  workExperienceYears: ['workexperienceinyears', 'workexperienceyears', 'experience', 'yearsofexperience'],
  professionalSkills: ['professionalskills', 'skills'],
  industriesWorkedIn: ['industriesworkedin', 'industry'],
  rolesPlayed: ['rolesplayed'],
  linkedinLink: ['linkedinlink', 'linkedinurl', 'linkedinprofile', 'linkedin'],
  facebookLink: ['facebooklink', 'facebookurl', 'facebook'],
  mentor: ['wouldyouliketomentorthestudent', 'wouldyouliketomentorstudents', 'wouldyouliketomentor', 'mentor'],
  volunteer: ['wouldyouliketobeawebinarspeaker', 'wouldyouliketobeavolunteerspeaker', 'wouldyouliketobeavolunteer', 'volunteer'],
  scholarships: ['doyouwanttocontributetoscholarshipsforstudents', 'contributetoscholarships', 'scholarships'],
  contactStatus: ['dataverification', 'verificationstatus', 'contactstatus'],
  remarks: ['remarks', 'notes']
};

const CORE_DETECTION_FIELDS = [
  'name', 'mobile', 'email', 'batch', 'department', 'company', 'designation', 'currentLocation'
];

// Build reverse lookup: normalized alias -> canonical field(s)
const ALIAS_TO_FIELDS = new Map();
for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
  for (const alias of aliases) {
    if (!ALIAS_TO_FIELDS.has(alias)) {
      ALIAS_TO_FIELDS.set(alias, []);
    }
    ALIAS_TO_FIELDS.get(alias).push(field);
  }
}

/**
 * Converts any Excel cell value cleanly into a trimmed string without
 * losing digits to scientific notation on numeric phone numbers.
 */
const cellToCleanString = (val, { integerNumeric = false } = {}) => {
  if (val === undefined || val === null) return '';
  if (val instanceof Date) {
    return isNaN(val.getTime()) ? '' : val.toISOString();
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    if (integerNumeric || Math.abs(val) >= 1e6) {
      return val.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 0 }).trim();
    }
    return String(val).trim();
  }
  return String(val).trim();
};

// Excel Serial Date Converter (exact calendar date stored at UTC midnight to avoid TZ shift)
const parseExcelDate = (excelDate) => {
  if (excelDate === undefined || excelDate === null || excelDate === '') return null;
  if (excelDate instanceof Date) {
    if (isNaN(excelDate.getTime())) return null;
    return new Date(Date.UTC(excelDate.getFullYear(), excelDate.getMonth(), excelDate.getDate()));
  }
  if (typeof excelDate === 'number' || (typeof excelDate === 'string' && excelDate.trim() !== '' && !isNaN(Number(excelDate)))) {
    const num = Number(excelDate);
    if (num > 1000 && num < 100000 && XLSX.SSF && typeof XLSX.SSF.parse_date_code === 'function') {
      const parsedCode = XLSX.SSF.parse_date_code(num);
      if (parsedCode && parsedCode.y && parsedCode.m && parsedCode.d) {
        return new Date(Date.UTC(parsedCode.y, parsedCode.m - 1, parsedCode.d));
      }
    }
  }
  const str = String(excelDate).trim();
  if (!str || PLACEHOLDER_TOKENS.has(str.toLowerCase())) return null;
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return new Date(Date.UTC(y, m - 1, d));
    }
  }
  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? null : new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
};

const emptyToNull = (val) => {
  if (val === undefined || val === null) return null;
  const str = String(val).trim();
  if (!str || PLACEHOLDER_TOKENS.has(str.toLowerCase())) return null;
  return str;
};

const normalizeGender = (rawGender) => {
  const cleaned = emptyToNull(rawGender);
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (lower === 'm' || lower === 'male') return 'Male';
  if (lower === 'f' || lower === 'female') return 'Female';
  if (lower === 'other' || lower === 'others' || lower === 'o') return 'Other';
  return null;
};

const parseExperienceYears = (rawVal) => {
  const cleaned = emptyToNull(rawVal);
  if (!cleaned) return null;
  if (!isNaN(Number(cleaned))) {
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  const lower = cleaned.toLowerCase();
  const monthsMatch = lower.match(/^(\d+(?:\.\d+)?)\s*months?$/);
  if (monthsMatch) {
    return Number((Number(monthsMatch[1]) / 12).toFixed(2));
  }
  const yearsMatch = lower.match(/^(\d+(?:\.\d+)?)\s*years?$/);
  if (yearsMatch) {
    return Number(yearsMatch[1]);
  }
  return null;
};

const normalizeContactStatus = (rawStatus) => {
  const cleaned = emptyToNull(rawStatus);
  if (!cleaned) return null;
  const norm = cleaned.toLowerCase().replace(/[^a-z]/g, '');
  if (norm.includes('reachedcomplete') || norm === 'completed') return 'REACHED_COMPLETE';
  if (norm.includes('notreached')) return 'NOT_REACHED';
  if (norm.includes('reachedincomplete')) return 'REACHED_INCOMPLETE';
  if (norm.includes('notattempted')) return 'NOT_ATTEMPTED';
  return null;
};

const PLACEHOLDER_TOKENS = new Set(['-', '--', 'n/a', 'na', 'null', 'undefined', 'none', 'nil']);

const normalizeEmail = (val) => {
  if (!val) return null;
  const cleaned = cellToCleanString(val).toLowerCase();
  if (!cleaned || PLACEHOLDER_TOKENS.has(cleaned) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
};

const normalizePhone = (val) => {
  if (val === undefined || val === null) return null;
  const raw = cellToCleanString(val, { integerNumeric: true });
  if (!raw || PLACEHOLDER_TOKENS.has(raw.toLowerCase())) return null;
  let digits = raw.replace(/\.0+$/, '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  if (digits.length < 7 || /^0+$/.test(digits)) {
    return null;
  }
  return digits;
};

// Clean Mobile Number String (returns '' when missing/placeholder; never returns fake '0000000000')
const sanitizeMobile = (rawMobile) => {
  return normalizePhone(rawMobile) || '';
};

// Convert string truthy/falsy values ("Yes", "No", "True", "1") to Boolean, or null when absent
const parseBoolean = (val) => {
  const cleaned = emptyToNull(val);
  if (!cleaned) return null;
  const str = cleaned.toLowerCase();
  if (str === 'yes' || str === 'y' || str === 'true' || str === '1') return true;
  if (str === 'no' || str === 'n' || str === 'false' || str === '0') return false;
  return null;
};

/**
 * Scans the first 10 rows of a worksheet to locate the real header row
 * (skipping banner/title/merged-header rows) and builds a normalized header lookup.
 */
const detectHeaderRow = (sheet) => {
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  const scanLimit = Math.min(10, matrix.length);

  for (let rowIdx = 0; rowIdx < scanLimit; rowIdx++) {
    const rowCells = Array.isArray(matrix[rowIdx]) ? matrix[rowIdx] : [];
    const matchedCoreFields = new Set();
    const rawHeaders = [];
    const normalizedToRawKey = new Map();

    for (const cell of rowCells) {
      const raw = cellToCleanString(cell);
      if (!raw) continue;
      rawHeaders.push(raw);

      const norm = normalizeHeader(raw);
      if (!norm) continue;
      if (!normalizedToRawKey.has(norm)) {
        normalizedToRawKey.set(norm, raw);
      }

      const fields = ALIAS_TO_FIELDS.get(norm) || [];
      for (const f of fields) {
        if (CORE_DETECTION_FIELDS.includes(f)) {
          matchedCoreFields.add(f);
        }
      }
    }

    if (matchedCoreFields.size >= 2) {
      return {
        found: true,
        headerRowIndex: rowIdx,
        rawHeaders,
        normalizedToRawKey,
        matchedCoreFields
      };
    }
  }

  // Fallback inspection of first non-empty row so caller can show detectedHeaders on 400 error
  let fallbackHeaders = [];
  for (let rowIdx = 0; rowIdx < scanLimit; rowIdx++) {
    const rowCells = Array.isArray(matrix[rowIdx]) ? matrix[rowIdx] : [];
    const nonEmpty = rowCells.map((c) => cellToCleanString(c)).filter(Boolean);
    if (nonEmpty.length > 0) {
      fallbackHeaders = nonEmpty;
      break;
    }
  }

  return {
    found: false,
    headerRowIndex: 0,
    rawHeaders: fallbackHeaders,
    normalizedToRawKey: new Map(),
    matchedCoreFields: new Set()
  };
};

/**
 * Resolves which canonical fields have at least one mapped column in a sheet's header row.
 */
const getMappedCanonicalFields = (normalizedToRawKey) => {
  const mapped = new Set();
  for (const normKey of normalizedToRawKey.keys()) {
    const fields = ALIAS_TO_FIELDS.get(normKey) || [];
    for (const f of fields) mapped.add(f);
  }
  return mapped;
};

// Standard Single Sheet Alumni Parser
const parseExcelBuffer = (buffer) => {
  const result = parseMasterSheetAlumni(buffer);
  return result.parsedAlumni;
};

// Advanced Multi-Sheet Master Sheet Parser with Fuzzy Header Mapping & Auto Header-Row Detection
const parseMasterSheetAlumni = (buffer) => {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetNames = workbook.SheetNames || [];

  const alumniSheetRegex = /(alumni|graduated|alumni_data|alumni_master|alumni_records|cse|it|ece|eee|mech|civil|aids)/i;
  const summarySheetRegex = /^(to\s*print|print|summary|overview|report|dataset\s*info)$/i;
  const targetSheetName = sheetNames.find(s => alumniSheetRegex.test(s)) || sheetNames[0] || '';

  const parsedAlumni = [];
  const invalidRows = [];
  const allDetectedHeaders = new Set();
  const mappedSheets = [];
  let totalRowsScanned = 0;
  let hasMappedName = false;
  let hasMappedContact = false;

  // Detect headers on all sheets first so metadata/summary/print sheets (e.g. "Dataset Info", "To Print", narrow "Sheet2")
  // are skipped when at least one rich primary alumni sheet exists.
  const sheetMetaList = sheetNames.map((sName) => {
    const sheet = workbook.Sheets[sName];
    const detection = detectHeaderRow(sheet);
    detection.rawHeaders.forEach((h) => allDetectedHeaders.add(h));
    const mappedFields = getMappedCanonicalFields(detection.normalizedToRawKey);
    return { sName, sheet, detection, mappedFields };
  });

  const validSheets = sheetMetaList.filter(
    (s) => s.detection.found && s.mappedFields.has('name') && (s.mappedFields.has('mobile') || s.mappedFields.has('email'))
  );

  const nonSummaryValidSheets = validSheets.filter((s) => !summarySheetRegex.test(s.sName.trim()));
  const candidateSheets = nonSummaryValidSheets.length > 0
    ? nonSummaryValidSheets
    : (validSheets.length > 0 ? validSheets : sheetMetaList.filter((s) => s.detection.found));

  const maxMappedCols = candidateSheets.reduce((max, s) => Math.max(max, s.mappedFields.size), 0);
  const filteredRichSheets = maxMappedCols >= 10
    ? candidateSheets.filter((s) => s.mappedFields.size > 5)
    : candidateSheets;

  const sheetsToProcess = filteredRichSheets.length > 0 ? filteredRichSheets : candidateSheets;

  for (const { sName, sheet, detection, mappedFields } of sheetsToProcess) {
    mappedSheets.push(sName);
    if (mappedFields.has('name')) hasMappedName = true;
    if (mappedFields.has('mobile') || mappedFields.has('email')) hasMappedContact = true;

    const rows = XLSX.utils.sheet_to_json(sheet, {
      range: detection.headerRowIndex,
      defval: ''
    });

    rows.forEach((row, idx) => {
      const excelRowNumber = detection.headerRowIndex + 2 + idx;

      // Skip completely blank trailing/empty rows before counting totalRowsScanned
      const hasAnyCellContent = Object.values(row).some((v) => cellToCleanString(v) !== '');
      if (!hasAnyCellContent) {
        return;
      }

      totalRowsScanned++;

      // Build normalized key -> cell value map for this row (exact normalized key matching only)
      const normRowMap = new Map();
      for (const rawKey of Object.keys(row)) {
        const normKey = normalizeHeader(rawKey);
        if (!normKey) continue;
        if (!normRowMap.has(normKey)) {
          normRowMap.set(normKey, row[rawKey]);
        }
      }

      const getRawField = (canonicalField) => {
        const aliases = HEADER_ALIASES[canonicalField] || [];
        for (const alias of aliases) {
          if (normRowMap.has(alias)) {
            const rawVal = normRowMap.get(alias);
            const cleanedVal = cellToCleanString(rawVal);
            if (cleanedVal !== '' && !PLACEHOLDER_TOKENS.has(cleanedVal.toLowerCase())) {
              return rawVal;
            }
          }
        }
        return '';
      };

      const getField = (canonicalField, opts) => {
        const val = cellToCleanString(getRawField(canonicalField), opts);
        return PLACEHOLDER_TOKENS.has(val.toLowerCase()) ? '' : val;
      };

      // 1. Core Identity Fields
      const name = getField('name');
      const salutation = getField('salutation');
      const regNo = getField('regNo');
      const rawMobile = getRawField('mobile');
      const mobile = normalizePhone(rawMobile) || '';
      const rawEmail = getField('email');
      const email = normalizeEmail(rawEmail) || '';

      const isPlaceholderName = PLACEHOLDER_NAMES.has(name.toLowerCase());
      if (!name || isPlaceholderName) {
        invalidRows.push({
          row: excelRowNumber,
          sheet: sName,
          alumniName: name || 'Unknown',
          name: name || 'Unknown',
          email,
          reason: isPlaceholderName
            ? `Placeholder name value "${name}" is not allowed`
            : (!email && !mobile ? 'Missing name, email, and phone number' : 'Missing required column value: Name')
        });
        return;
      }

      if (rawEmail && !email) {
        invalidRows.push({
          row: excelRowNumber,
          sheet: sName,
          alumniName: name,
          name,
          email: rawEmail,
          reason: `Invalid email format: "${rawEmail}"`
        });
        return;
      }

      // 2. Personal & Location Fields (missing values stored strictly as null)
      const salutationVal = emptyToNull(salutation);
      const regNoVal = emptyToNull(regNo);
      const gender = normalizeGender(getField('gender'));
      const dobRaw = getRawField('dob');
      const label = emptyToNull(getField('label'));
      const profileUpdatedOnRaw = getRawField('profileUpdatedOn');

      const currentLocation = emptyToNull(getField('currentLocation'));
      const homeTown = emptyToNull(getField('homeTown'));
      const correspondenceAddress = emptyToNull(getField('correspondenceAddress'));
      const correspondenceCity = emptyToNull(getField('correspondenceCity'));
      const correspondenceState = emptyToNull(getField('correspondenceState'));
      const correspondenceCountry = emptyToNull(getField('correspondenceCountry'));
      const correspondencePincode = emptyToNull(getField('correspondencePincode', { integerNumeric: true }));
      const areaInCityTownLocation = emptyToNull(getField('areaInCityTownLocation'));
      const chapter = emptyToNull(getField('chapter'));

      // 3. Academic Background (null when absent; infer batch/dept from label/course/sheet only when unambiguous)
      const educationalCourse = emptyToNull(getField('educationalCourse'));
      const educationalInstitute = emptyToNull(getField('educationalInstitute'));
      const higherStudies = emptyToNull(getField('higherStudies'));
      const startYear = emptyToNull(getField('startYear', { integerNumeric: true }));
      let batch = emptyToNull(getField('batch', { integerNumeric: true }));

      if (!batch) {
        const yearMatch = `${label || ''} ${sName}`.match(/(19\d\d|20\d\d)/);
        if (yearMatch) batch = yearMatch[1];
      }

      let department = emptyToNull(getField('department'));
      if (!department) {
        const deptMatch = `${label || ''} ${educationalCourse || ''} ${sName}`.match(/\b(CSE|IT|ECE|EEE|MECH|CIVIL|AIDS)\b/i);
        if (deptMatch) department = deptMatch[1].toUpperCase();
      }

      // 4. Professional Details & Experience
      const company = emptyToNull(getField('company'));
      const position = emptyToNull(getField('designation'));
      const workExperienceYears = parseExperienceYears(getRawField('workExperienceYears'));
      const professionalSkillsRaw = emptyToNull(getField('professionalSkills'));
      const industriesWorkedIn = emptyToNull(getField('industriesWorkedIn'));
      const rolesPlayed = emptyToNull(getField('rolesPlayed'));
      const linkedinLink = emptyToNull(getField('linkedinLink'));
      const facebookLink = emptyToNull(getField('facebookLink'));

      // 5. Engagement & Contribution Preferences + Optional Verification Status
      const mentorRaw = getRawField('mentor');
      const volunteerRaw = getRawField('volunteer');
      const scholarshipRaw = getRawField('scholarships');
      const importedContactStatus = normalizeContactStatus(getRawField('contactStatus'));
      const importedRemarks = emptyToNull(getField('remarks'));

      const parsedSkills = professionalSkillsRaw
        ? professionalSkillsRaw.split(',').map(s => s.trim()).filter(Boolean)
        : null;

      const recordObj = {
        rowIndex: excelRowNumber,
        name,
        salutation: salutationVal,
        regNo: regNoVal,
        gender,
        mobile: mobile || null,
        dob: parseExcelDate(dobRaw),
        email: email || null,
        label,
        profileUpdatedOn: parseExcelDate(profileUpdatedOnRaw),

        currentLocation,
        homeTown,
        areaInCityTownLocation,
        chapter,
        address: {
          correspondenceAddress,
          city: correspondenceCity,
          state: correspondenceState,
          country: correspondenceCountry,
          pincode: correspondencePincode
        },

        batch: batch ? String(batch) : null,
        graduationYear: batch ? String(batch) : null,
        department,
        degree: educationalCourse,
        educationalCourse,
        educationalInstitute,
        startYear,
        endYear: batch ? String(batch) : null,
        higherStudies,

        professional: {
          company,
          position,
          experienceYears: workExperienceYears,
          skills: parsedSkills && parsedSkills.length > 0 ? parsedSkills : null,
          rolesPlayed,
          industriesWorkedIn
        },

        socials: {
          linkedin: linkedinLink,
          facebook: facebookLink
        },

        contributions: {
          mentorStudents: parseBoolean(mentorRaw),
          webinarSpeaker: parseBoolean(volunteerRaw),
          scholarships: parseBoolean(scholarshipRaw)
        }
      };

      if (importedContactStatus) {
        recordObj.contactStatus = importedContactStatus;
      }
      if (importedRemarks) {
        recordObj.backOfficerRemarks = importedRemarks;
      }

      parsedAlumni.push(recordObj);
    });
  }

  const detectedHeaders = Array.from(allDetectedHeaders);
  const missingMappings = [];
  if (!hasMappedName) missingMappings.push('name (e.g. Name, Full Name, Alumni Name)');
  if (!hasMappedContact) missingMappings.push('phone/email (e.g. Mobile No, Phone, Email)');

  const headerValidationError = missingMappings.length > 0
    ? {
        missingMappings,
        detectedHeaders,
        message: `Header mapping failed: could not map required column(s): ${missingMappings.join(' & ')}. Detected headers: ${detectedHeaders.length > 0 ? detectedHeaders.join(', ') : '(none)'}`
      }
    : null;

  return {
    targetSheetName: mappedSheets[0] || targetSheetName || 'Unknown',
    isDedicatedSheet: validSheets.length > 0,
    sheetNamesScanned: sheetNames,
    totalRowsScanned,
    parsedAlumni,
    invalidRows,
    validationErrors: invalidRows,
    detectedHeaders,
    headerValidationError
  };
};

module.exports = {
  normalizeHeader,
  normalizeEmail,
  normalizePhone,
  detectHeaderRow,
  sanitizeMobile,
  parseExcelBuffer,
  parseMasterSheetAlumni,
  HEADER_ALIASES
};
