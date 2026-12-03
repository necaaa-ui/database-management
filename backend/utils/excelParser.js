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
  mobile: [
    'phone', 'phoneno', 'phonenumber', 'mobile', 'mobileno', 'mobilenumber',
    'mobilephoneno', 'contact', 'contactno', 'contactnumber', 'whatsapp', 'whatsappno'
  ],
  email: ['email', 'emailid', 'emailaddress', 'mail', 'personalemail', 'officialemail'],
  batch: [
    'batch', 'year', 'passoutyear', 'yearofpassing', 'graduationyear',
    'passedout', 'endyear', 'passingyear', 'batchyear'
  ],
  department: ['department', 'dept', 'branch', 'course', 'stream', 'degree', 'educationalcourse'],
  company: ['company', 'organization', 'organisation', 'employer', 'workplace', 'currentcompany', 'companyname'],
  designation: ['designation', 'role', 'jobtitle', 'position', 'currentposition'],
  currentLocation: ['location', 'city', 'currentlocation', 'address', 'place', 'currentcity'],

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
  linkedinLink: ['linkedinlink', 'linkedinurl', 'linkedin'],
  facebookLink: ['facebooklink', 'facebookurl', 'facebook'],
  mentor: ['wouldyouliketomentorstudents', 'wouldyouliketomentor', 'mentor'],
  volunteer: ['wouldyouliketobeavolunteerspeaker', 'wouldyouliketobeavolunteer', 'volunteer'],
  scholarships: ['doyouwanttocontributetoscholarshipsforstudents', 'contributetoscholarships', 'scholarships']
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

// Excel Serial Date Converter
const parseExcelDate = (excelDate) => {
  if (!excelDate) return null;
  if (excelDate instanceof Date) return isNaN(excelDate.getTime()) ? null : excelDate;
  if (typeof excelDate === 'number' || (typeof excelDate === 'string' && excelDate.trim() !== '' && !isNaN(Number(excelDate)))) {
    const num = Number(excelDate);
    if (num > 10000 && num < 60000) {
      const date = new Date(Math.round((num - 25569) * 86400 * 1000));
      return isNaN(date.getTime()) ? null : date;
    }
  }
  const parsed = new Date(excelDate);
  return isNaN(parsed.getTime()) ? null : parsed;
};

// Clean Mobile Number String (returns '' when missing; never returns fake '0000000000')
const sanitizeMobile = (rawMobile) => {
  const str = cellToCleanString(rawMobile, { integerNumeric: true });
  if (!str) return '';

  let cleaned = str
    .replace(/^#\s*/, '')
    .replace(/^\+91[\s\-]?/, '')
    .replace(/\.0+$/, '')
    .replace(/[\s\-\(\)]/g, '');

  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    cleaned = cleaned.substring(2);
  }

  if (!cleaned || /^0+$/.test(cleaned)) {
    return '';
  }
  return cleaned;
};

// Convert string truthy values ("Yes", "Y", "True", "1") to Boolean
const parseBoolean = (val) => {
  if (!val) return false;
  const str = String(val).trim().toLowerCase();
  return str === 'yes' || str === 'y' || str === 'true' || str === '1';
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
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const sheetNames = workbook.SheetNames || [];

  const alumniSheetRegex = /(alumni|graduated|alumni_data|alumni_master|alumni_records|cse|it|ece|eee|mech|civil|aids)/i;
  const targetSheetName = sheetNames.find(s => alumniSheetRegex.test(s)) || sheetNames[0] || '';

  const parsedAlumni = [];
  const invalidRows = [];
  const allDetectedHeaders = new Set();
  const mappedSheets = [];
  let totalRowsScanned = 0;
  let hasMappedName = false;
  let hasMappedContact = false;

  // Detect headers on all sheets first so metadata-only sheets (e.g. "Dataset Info") are skipped
  // when at least one real alumni sheet exists.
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

  const sheetsToProcess = validSheets.length > 0 ? validSheets : sheetMetaList.filter((s) => s.detection.found);

  for (const { sName, sheet, detection, mappedFields } of sheetsToProcess) {
    mappedSheets.push(sName);
    if (mappedFields.has('name')) hasMappedName = true;
    if (mappedFields.has('mobile') || mappedFields.has('email')) hasMappedContact = true;

    const rows = XLSX.utils.sheet_to_json(sheet, {
      range: detection.headerRowIndex,
      defval: ''
    });

    totalRowsScanned += rows.length;

    rows.forEach((row, idx) => {
      const excelRowNumber = detection.headerRowIndex + 2 + idx;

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
            if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
              return rawVal;
            }
          }
        }
        return '';
      };

      const getField = (canonicalField, opts) => cellToCleanString(getRawField(canonicalField), opts);

      // 1. Core Identity Fields
      const name = getField('name');
      const rawMobile = getRawField('mobile');
      const mobile = sanitizeMobile(rawMobile);
      const email = getField('email').toLowerCase();

      // Skip completely blank rows
      if (!name && !email && !mobile && !cellToCleanString(rawMobile)) {
        return;
      }

      const isPlaceholderName = PLACEHOLDER_NAMES.has(name.toLowerCase());
      if (!name || isPlaceholderName) {
        invalidRows.push({
          row: excelRowNumber,
          sheet: sName,
          name: name || '',
          email,
          reason: isPlaceholderName
            ? `Placeholder name value "${name}" is not allowed`
            : 'Missing required column value: Name'
        });
        return;
      }

      if (!email && !mobile) {
        invalidRows.push({
          row: excelRowNumber,
          sheet: sName,
          name,
          reason: 'Missing contact identifier (requires at least a valid Email or Mobile/Phone number)'
        });
        return;
      }

      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        invalidRows.push({
          row: excelRowNumber,
          sheet: sName,
          name,
          email,
          reason: `Invalid email format: "${email}"`
        });
        return;
      }

      // 2. Personal & Location Fields
      const rawGender = getField('gender');
      const gender = ['Male', 'Female'].includes(rawGender) ? rawGender : (rawGender ? 'Other' : '');
      const dobRaw = getRawField('dob');
      const label = getField('label');
      const profileUpdatedOnRaw = getRawField('profileUpdatedOn');

      const currentLocation = getField('currentLocation');
      const homeTown = getField('homeTown');
      const correspondenceAddress = getField('correspondenceAddress');
      const correspondenceCity = getField('correspondenceCity');
      const correspondenceState = getField('correspondenceState');
      const correspondenceCountry = getField('correspondenceCountry');
      const correspondencePincode = getField('correspondencePincode', { integerNumeric: true });
      const areaInCityTownLocation = getField('areaInCityTownLocation');
      const chapter = getField('chapter');

      // 3. Academic Background (no fake '2024' or 'CSE' fallback when absent)
      const educationalCourse = getField('educationalCourse');
      const educationalInstitute = getField('educationalInstitute');
      const startYear = getField('startYear', { integerNumeric: true });
      let batch = getField('batch', { integerNumeric: true });

      if (!batch) {
        const yearMatch = `${label} ${sName}`.match(/(19\d\d|20\d\d)/);
        if (yearMatch) batch = yearMatch[1];
      }

      let department = getField('department');
      if (!department) {
        const deptMatch = `${label} ${sName}`.match(/\b(CSE|IT|ECE|EEE|MECH|CIVIL|AIDS)\b/i);
        if (deptMatch) department = deptMatch[1].toUpperCase();
      }

      // 4. Professional Details & Experience
      const company = getField('company');
      const position = getField('designation');
      const workExperienceYears = Number(getField('workExperienceYears')) || 0;
      const professionalSkillsRaw = getField('professionalSkills');
      const industriesWorkedIn = getField('industriesWorkedIn');
      const rolesPlayed = getField('rolesPlayed');
      const linkedinLink = getField('linkedinLink');
      const facebookLink = getField('facebookLink');

      // 5. Engagement & Contribution Preferences
      const mentorRaw = getRawField('mentor');
      const volunteerRaw = getRawField('volunteer');
      const scholarshipRaw = getRawField('scholarships');

      parsedAlumni.push({
        rowIndex: excelRowNumber,
        name,
        gender,
        mobile,
        dob: parseExcelDate(dobRaw),
        email,
        label,
        profileUpdatedOn: parseExcelDate(profileUpdatedOnRaw) || new Date(),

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

        batch: batch ? String(batch) : '',
        graduationYear: batch ? String(batch) : '',
        department: department || '',
        degree: educationalCourse || '',
        educationalCourse,
        educationalInstitute,
        startYear,
        endYear: batch ? String(batch) : '',

        professional: {
          company: company || '',
          position: position || '',
          experienceYears: workExperienceYears,
          skills: professionalSkillsRaw ? professionalSkillsRaw.split(',').map(s => s.trim()).filter(Boolean) : [],
          rolesPlayed: rolesPlayed || position || '',
          industriesWorkedIn: industriesWorkedIn || ''
        },

        socials: {
          linkedin: linkedinLink || '',
          facebook: facebookLink || ''
        },

        contributions: {
          mentorStudents: parseBoolean(mentorRaw),
          webinarSpeaker: parseBoolean(volunteerRaw),
          scholarships: parseBoolean(scholarshipRaw)
        }
      });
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
  detectHeaderRow,
  sanitizeMobile,
  parseExcelBuffer,
  parseMasterSheetAlumni,
  HEADER_ALIASES
};
