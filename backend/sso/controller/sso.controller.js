const jwt = require('jsonwebtoken');
const { decryptSSOToken, buildSSORedirectURL } = require('vaave-sso-sdk');
const User = require('../../models/User');

const getFrontendBaseUrl = () => {
  return (process.env.FRONTEND_URL || 'https://necalumni.nec.edu.in/database-management').replace(/\/+$/, '');
};

const getFrontendLoginUrl = () => {
  return `${getFrontendBaseUrl()}/login`;
};

const getFrontendDashboardUrl = () => {
  return `${getFrontendBaseUrl()}/dashboard`;
};

const redirectWithError = (res, message) => {
  return res.redirect(302, `${getFrontendLoginUrl()}?sso_error=${encodeURIComponent(message)}`);
};

/**
 * @desc    Generate Vaave SSO Login Redirect URL for Alumni Portal
 * @route   GET /api/dashboard/sso-url, GET /database-management/api/dashboard/sso-url
 * @access  Public
 */
exports.getSSORedirectLink = (req, res) => {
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
 * @desc    Vaave SSO Callback Handler for NEC Alumni Outreach & Chamber CRM
 * @route   GET /api/dashboard/sso, GET /alumnimain/api/dashboard/sso
 * @access  Public (Token Verified via Vaave SDK + Institutional Registry Role Lookup)
 */
exports.handleAlumniSSO = async (req, res) => {
  if (req.query.error) {
    console.warn('[Vaave SSO] Provider returned error:', req.query.error);
    return redirectWithError(res, `SSO provider error: ${req.query.error}`);
  }

  const token = req.query.token || req.query.sso_token;
  if (!token) {
    return res.status(400).json({ success: false, error: 'Token is required' });
  }

  const ssoSecret = (process.env.VAAVE_SEED || process.env.SEED || '').trim();
  if (!ssoSecret || ssoSecret === 'your_vaave_base64_secret_here') {
    console.error('[Vaave SSO] Configuration error: valid Base64 SEED / VAAVE_SEED is missing in environment');
    return redirectWithError(
      res,
      'Vaave SSO secret key (SEED) is not configured on server. Please set the Vaave Base64 SEED in backend/.env.'
    );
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
    console.log('[Vaave SSO] Decrypted payload status:', {
      success: decrypted?.success,
      detailKeys: decrypted?.details ? Object.keys(decrypted.details) : []
    });

    const extractedEmail =
      decrypted?.details?.email ||
      decrypted?.details?.user?.email ||
      decrypted?.details?.email_id ||
      decrypted?.details?.user_email;

    if (!decrypted || decrypted.success === false || !extractedEmail) {
      console.warn('[Vaave SSO] Decrypt failed or email missing:', decrypted?.message);
      return redirectWithError(res, decrypted?.message || 'Invalid or expired SSO token. Please try again.');
    }

    email = String(extractedEmail).toLowerCase().trim();
    ssoName = String(
      decrypted?.details?.name ||
      decrypted?.details?.user?.name ||
      decrypted?.details?.full_name ||
      ''
    ).trim();
    console.log('[Vaave SSO] Fetched verified email from Vaave:', email);
  } catch (err) {
    console.error('[Vaave SSO] Token decrypt error:', err);
    return redirectWithError(res, 'Invalid or expired SSO token. Please try again.');
  }

  try {
    const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const user =
      (await User.findOne({ email })) ||
      (await User.findOne({ email: { $regex: new RegExp(`^${escapedEmail}$`, 'i') } }));

    if (!user) {
      console.warn('[Vaave SSO] Email not registered in MongoDB:', email);
      return redirectWithError(
        res,
        `Access restricted. Vaave email (${email}) is not registered in the institutional system registry. Contact Admin.`
      );
    }

    if (!user.isActive) {
      console.warn('[Vaave SSO] Deactivated account blocked:', email);
      return redirectWithError(res, 'Your account is deactivated. Contact Admin.');
    }

    if (user.registrationStatus === 'REJECTED') {
      console.warn('[Vaave SSO] Rejected account blocked:', email);
      return redirectWithError(res, 'Your registration request was rejected. Please contact the Admin.');
    }

    // Auto-approve verified institutional SSO users who are still marked PENDING_APPROVAL
    if (user.registrationStatus !== 'APPROVED') {
      user.registrationStatus = 'APPROVED';
      user.approvalDate = new Date();
      if (!user.name && ssoName) {
        user.name = ssoName;
      }
      await user.save();
    }

    const appToken = jwt.sign(
      {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department
      },
      process.env.JWT_SECRET || 'crm_super_secret_jwt_key_2026',
      { expiresIn: '7d' }
    );

    console.log(`[Vaave SSO] Authenticated ${user.email} (${user.role}) -> redirecting to /dashboard`);
    return res.redirect(302, `${getFrontendDashboardUrl()}?sso_token=${encodeURIComponent(appToken)}`);
  } catch (err) {
    console.error('[Vaave SSO] User lookup error:', err);
    return redirectWithError(res, 'Server error during SSO authentication.');
  }
};
