const jwt = require('jsonwebtoken');
const { decryptSSOToken, buildSSORedirectURL } = require('vaave-sso-sdk');
const User = require('../../models/User');

const VAAVE_LOGIN_URL = process.env.VAAVE_LOGIN_URL || 'https://alumni.nec.edu.in/user/login.dz';
const SESSION_COOKIE_NAME = 'crm_session';

const getFrontendBaseUrl = (req) => {
  const isLocalRequest = req?.hostname === 'localhost' || req?.hostname === '127.0.0.1';
  if (process.env.NODE_ENV !== 'production' && isLocalRequest) {
    return 'http://localhost:3000';
  }
  return (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
};

const getSessionCookieOptions = () => {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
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
  const token = req.query.token || req.query.sso_token;

  if (req.query.error) {
    console.warn('[Vaave SSO] Provider returned error:', req.query.error);
    return res.redirect(302, VAAVE_LOGIN_URL);
  }

  if (!token) {
    return res.redirect(302, VAAVE_LOGIN_URL);
  }

  const ssoSecret = (process.env.VAAVE_SEED || process.env.SEED || '').trim();
  if (!ssoSecret || ssoSecret === 'your_vaave_base64_secret_here') {
    console.error('[Vaave SSO] Configuration error: valid Base64 SEED / VAAVE_SEED is missing in environment');
    return res.redirect(302, VAAVE_LOGIN_URL);
  }

  let email;
  let ssoName;
  try {
    const rawToken = String(token);
    let decoded = rawToken;
    if (rawToken.includes('%')) {
      try {
        decoded = decodeURIComponent(rawToken);
      } catch (_) {
        decoded = rawToken;
      }
    }

    const decrypted = await decryptSSOToken(decoded, ssoSecret);
    const extractedEmail =
      decrypted?.details?.email ||
      decrypted?.details?.user?.email ||
      decrypted?.details?.email_id ||
      decrypted?.details?.user_email;

    if (!decrypted || decrypted.success === false || !extractedEmail) {
      console.warn('[Vaave SSO] Decrypt failed or email missing:', decrypted?.message);
      return res.redirect(302, VAAVE_LOGIN_URL);
    }

    email = String(extractedEmail).trim().toLowerCase();
    ssoName = String(
      decrypted?.details?.name ||
      decrypted?.details?.user?.name ||
      decrypted?.details?.full_name ||
      ''
    ).trim();
    console.log('[Vaave SSO] Fetched verified email from Vaave:', email);
  } catch (err) {
    console.error('[Vaave SSO] Token decryption error:', err.message);
    return res.redirect(302, VAAVE_LOGIN_URL);
  }

  try {
    const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const user =
      (await User.findOne({ email })) ||
      (await User.findOne({ email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } }));

    if (
      !user ||
      !user.isActive ||
      (user.status && user.status !== 'ACTIVE') ||
      user.registrationStatus === 'REJECTED'
    ) {
      console.warn('[Vaave SSO] Unauthorized or inactive account:', email);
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

    res.cookie(SESSION_COOKIE_NAME, sessionJwt, getSessionCookieOptions());

    const targetPath = getDashboardPathByRole(user.role);
    console.log(`[Vaave SSO] Set HttpOnly session cookie for ${user.email} (${user.role}) -> ${frontendBaseUrl}${targetPath}`);
    return res.redirect(302, `${frontendBaseUrl}${targetPath}`);
  } catch (err) {
    console.error('[Vaave SSO] User lookup error:', err.message);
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
