const jwt = require('jsonwebtoken');
const { decryptSSOToken, buildSSORedirectURL } = require('vaave-sso-sdk');
const User = require('../../models/User');

const VAAVE_LOGIN_URL = process.env.VAAVE_LOGIN_URL || 'https://alumni.nec.edu.in/user/login.dz';
const SESSION_COOKIE_NAME = 'crm_session';

const getFrontendBaseUrl = (req) => {
  const envUrl = (process.env.FRONTEND_URL || '').replace(/\/+$/, '');
  const hostHeader = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').toLowerCase();
  const originalUrl = String(req?.originalUrl || '');
  const isLocalHost =
    hostHeader.startsWith('localhost:') ||
    hostHeader === 'localhost' ||
    hostHeader.startsWith('127.0.0.1') ||
    (!hostHeader && (req?.hostname === 'localhost' || req?.hostname === '127.0.0.1'));

  if (originalUrl.startsWith('/database-management') && envUrl) {
    return envUrl;
  }
  if (process.env.NODE_ENV !== 'production' && isLocalHost) {
    return 'http://localhost:3000';
  }
  return envUrl || 'http://localhost:3000';
};

const getSessionCookieOptions = (req) => {
  const forwardedProto = req?.headers?.['x-forwarded-proto'];
  const hostHeader = String(req?.headers?.['x-forwarded-host'] || req?.headers?.host || '').toLowerCase();
  const isLocalHost =
    hostHeader.startsWith('localhost:') ||
    hostHeader === 'localhost' ||
    hostHeader.startsWith('127.0.0.1') ||
    (!hostHeader && (req?.hostname === 'localhost' || req?.hostname === '127.0.0.1'));
  const isHttps =
    Boolean(req?.secure) ||
    (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim().toLowerCase() === 'https') ||
    String(req?.originalUrl || '').startsWith('/database-management') ||
    (process.env.FRONTEND_URL || '').startsWith('https://');

  const secureFlag =
    Boolean(req?.secure) ||
    (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim().toLowerCase() === 'https') ||
    String(req?.originalUrl || '').startsWith('/database-management') ||
    (!isLocalHost && (isHttps || process.env.NODE_ENV === 'production'));

  return {
    httpOnly: true,
    secure: secureFlag,
    sameSite: 'lax',
    maxAge: 12 * 60 * 60 * 1000,
    path: '/'
  };
};

const getDashboardPathByRole = (role) => {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'HEAD_OFFICER':
      return '/head-office';
    case 'STAFF_COORDINATOR':
      return '/staff';
    case 'CHAMBER_BACK_OFFICER':
    case 'BACK_OFFICER':
      return '/back-office';
    case 'STUDENT_COORDINATOR':
      return '/student';
    default:
      return '/';
  }
};

/**
 * @desc    Generate Vaave SSO Login Redirect URL for Alumni Portal
 * @route   GET /chamber/sso-url, GET /api/dashboard/sso-url, GET /database-management/api/dashboard/sso-url
 * @access  Public
 */
const getSSORedirectLink = (req, res) => {
  const params = {
    client_id: process.env.VAAVE_CLIENT_ID || 'pmGbbv39yFwZfOB6',
    redirect_url:
      process.env.VAAVE_REDIRECT_URL ||
      'https://necalumni.nec.edu.in/database-management/api/dashboard/sso',
    server_domain: process.env.VAAVE_SERVER_DOMAIN || 'alumni.nec.edu.in'
  };

  const result = buildSSORedirectURL(params);
  if (!result.success) {
    return res.status(400).json({ success: false, message: result.message || 'Failed to build SSO URL' });
  }

  return res.json({ success: true, url: result.url });
};

/**
 * @desc    Vaave Cookie-Based SSO Callback Handler (Zero Query Params in Frontend URL)
 * @route   GET /chamber/sso, GET /api/dashboard/sso, GET /database-management/api/dashboard/sso
 * @access  Public
 */
const handleChamberSSO = async (req, res) => {
  const frontendBaseUrl = getFrontendBaseUrl(req);
  const token = req.query?.token || req.query?.sso_token || req.query?.data;
  const ssoSecret = (process.env.VAAVE_SEED || process.env.SEED || '').trim();

  console.log('[Vaave SSO] Callback hit:', {
    path: req.originalUrl?.split('?')[0],
    hostname: req.hostname,
    hostHeader: req.headers?.host || null,
    xForwardedHost: req.headers?.['x-forwarded-host'] || null,
    xForwardedProto: req.headers?.['x-forwarded-proto'] || null,
    secure: Boolean(req.secure),
    tokenReceived: Boolean(token),
    tokenLength: token ? String(token).length : 0,
    seedConfigured: Boolean(ssoSecret && ssoSecret !== 'your_vaave_base64_secret_here'),
    frontendBaseUrl
  });

  if (req.query?.error) {
    console.warn('[Vaave SSO] Provider returned error -> redirecting to Vaave login:', req.query.error);
    return res.redirect(302, VAAVE_LOGIN_URL);
  }

  if (!token) {
    console.warn('[Vaave SSO] Token missing in query -> redirecting to Vaave login:', VAAVE_LOGIN_URL);
    return res.redirect(302, VAAVE_LOGIN_URL);
  }

  if (!ssoSecret || ssoSecret === 'your_vaave_base64_secret_here') {
    console.error('[Vaave SSO] Configuration error: valid Base64 SEED / VAAVE_SEED is missing -> redirecting to Vaave login');
    return res.redirect(302, VAAVE_LOGIN_URL);
  }

  let email;
  let ssoName;
  try {
    const rawToken = String(token);
    const candidates = [rawToken];
    if (rawToken.includes('%')) {
      try {
        const uriDecoded = decodeURIComponent(rawToken);
        if (uriDecoded !== rawToken) candidates.push(uriDecoded);
      } catch (_) {
        // Ignore malformed percent sequence
      }
    }
    if (rawToken.includes(' ')) {
      candidates.push(rawToken.replace(/ /g, '+'));
    }

    let decrypted = null;
    for (const candidate of candidates) {
      try {
        const attempt = await decryptSSOToken(candidate, ssoSecret);
        if (attempt && attempt.success !== false) {
          decrypted = attempt;
          break;
        }
        decrypted = attempt;
      } catch (innerErr) {
        decrypted = { success: false, message: innerErr.message };
      }
    }

    const extractedEmail =
      decrypted?.details?.email ||
      decrypted?.details?.user?.email ||
      decrypted?.details?.email_id ||
      decrypted?.details?.user_email;

    if (!decrypted || decrypted.success === false || !extractedEmail) {
      console.warn('[Vaave SSO] Decrypt failed or email missing -> redirecting to Vaave login:', decrypted?.message || 'NO_EMAIL');
      return res.redirect(302, VAAVE_LOGIN_URL);
    }

    email = String(extractedEmail).trim().toLowerCase();
    ssoName = String(
      decrypted?.details?.name ||
      decrypted?.details?.user?.name ||
      decrypted?.details?.full_name ||
      ''
    ).trim();
    console.log('[Vaave SSO] Decrypted email from Vaave token:', email);
  } catch (err) {
    console.error('[Vaave SSO] Token decryption error -> redirecting to Vaave login:', err.message);
    return res.redirect(302, VAAVE_LOGIN_URL);
  }

  try {
    const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const user =
      (await User.findOne({ email })) ||
      (await User.findOne({ email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } }));

    if (!user) {
      console.warn('[Vaave SSO] User NOT found in CRM users collection -> redirecting to unauthorized:', {
        email,
        redirectTarget: `${frontendBaseUrl}/unauthorized`
      });
      return res.redirect(302, `${frontendBaseUrl}/unauthorized`);
    }

    console.log('[Vaave SSO] User lookup in DB:', {
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      status: user.status || 'ACTIVE',
      registrationStatus: user.registrationStatus
    });

    if (
      !user.isActive ||
      (user.status && user.status !== 'ACTIVE') ||
      user.registrationStatus === 'REJECTED'
    ) {
      console.warn('[Vaave SSO] Inactive or rejected account -> redirecting to unauthorized:', {
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        status: user.status,
        registrationStatus: user.registrationStatus,
        redirectTarget: `${frontendBaseUrl}/unauthorized`
      });
      return res.redirect(302, `${frontendBaseUrl}/unauthorized`);
    }

    // Auto-approve verified institutional SSO users still marked PENDING_APPROVAL
    if (user.registrationStatus !== 'APPROVED') {
      user.registrationStatus = 'APPROVED';
      user.approvalDate = new Date();
      if (!user.name && ssoName) {
        user.name = ssoName;
      }
      await user.save();
    }

    const sessionJwt = jwt.sign(
      {
        id: user._id || user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department
      },
      process.env.JWT_SECRET || 'crm_super_secret_jwt_key_2026',
      { expiresIn: '12h' }
    );

    const cookieOptions = getSessionCookieOptions(req);
    res.cookie(SESSION_COOKIE_NAME, sessionJwt, cookieOptions);

    const targetPath = getDashboardPathByRole(user.role);
    console.log('[Vaave SSO] Session cookie set and redirecting user:', {
      cookieName: SESSION_COOKIE_NAME,
      cookieOptions: {
        httpOnly: cookieOptions.httpOnly,
        secure: cookieOptions.secure,
        sameSite: cookieOptions.sameSite,
        path: cookieOptions.path
      },
      email: user.email,
      role: user.role,
      redirectTarget: `${frontendBaseUrl}${targetPath}`
    });
    return res.redirect(302, `${frontendBaseUrl}${targetPath}`);
  } catch (err) {
    console.error('[Vaave SSO] User lookup DB error -> redirecting to Vaave login:', err.message);
    return res.redirect(302, VAAVE_LOGIN_URL);
  }
};

module.exports = {
  VAAVE_LOGIN_URL,
  SESSION_COOKIE_NAME,
  getSessionCookieOptions,
  getDashboardPathByRole,
  getSSORedirectLink,
  handleChamberSSO
};
