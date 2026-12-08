const jwt = require('jsonwebtoken');
const { decryptSSOToken, buildSSORedirectURL } = require('vaave-sso-sdk');
const User = require('../../models/User');

const getFrontendLoginUrl = () => {
  const base = (process.env.FRONTEND_URL || 'https://necalumni.nec.edu.in/database-management').replace(/\/+$/, '');
  return `${base}/login`;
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
    return redirectWithError(res, `SSO provider error: ${req.query.error}`);
  }

  const token = req.query.token;
  if (!token) {
    return res.status(400).json({ success: false, error: 'Token is required' });
  }

  const ssoSecret = process.env.VAAVE_SEED || process.env.SEED;
  if (!ssoSecret) {
    console.error('SSO configuration error: SEED / VAAVE_SEED is missing in environment');
    return redirectWithError(res, 'SSO configuration error on server. Please contact Admin.');
  }

  let email;
  let ssoName;
  try {
    const decoded = decodeURIComponent(String(token));
    const decrypted = await decryptSSOToken(decoded, ssoSecret);

    if (!decrypted || decrypted.success === false || !decrypted.details?.email) {
      return redirectWithError(res, decrypted?.message || 'Invalid or expired SSO token. Please try again.');
    }

    email = String(decrypted.details.email).toLowerCase().trim();
    ssoName = decrypted.details.name ? String(decrypted.details.name).trim() : '';
  } catch (err) {
    console.error('SSO Token decrypt error:', err);
    return redirectWithError(res, 'Invalid or expired SSO token. Please try again.');
  }

  try {
    const user = await User.findOne({ email });

    if (!user) {
      return redirectWithError(
        res,
        'Access restricted. Your email is not registered in the institutional system registry. Contact Admin.'
      );
    }

    if (!user.isActive) {
      return redirectWithError(res, 'Your account is deactivated. Contact Admin.');
    }

    if (user.registrationStatus === 'REJECTED') {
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

    return res.redirect(302, `${getFrontendLoginUrl()}?sso_token=${encodeURIComponent(appToken)}`);
  } catch (err) {
    console.error('SSO user lookup error:', err);
    return redirectWithError(res, 'Server error during SSO authentication.');
  }
};
