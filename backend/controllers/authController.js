const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { hashPassword, comparePassword } = require('../utils/password');
const {
  SESSION_COOKIE_NAME,
  getSessionCookieOptions
} = require('../single-sign-on/controller/chamber.controller');

// @desc    Student Coordinator Self-Registration
// @route   POST /api/auth/student-register, POST /api/auth/register
// @access  Public
const studentRegister = async (req, res) => {
  try {
    const { name, email, password, mobile, department, year } = req.body;
    console.log("👉 Registration payload received:", { name, email, department, year });

    // 1. Validate required fields
    if (!name || !email || !password || !mobile || !department || !year) {
      return res.status(400).json({ 
        success: false, 
        message: 'Missing required fields. Please fill name, department, year, mobile, email, and password.' 
      });
    }

    const cleanMobile = String(mobile).trim();
    // 2. Validate mobile number
    if (!/^[0-9]{10}$/.test(cleanMobile)) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide a valid 10-digit mobile number.' 
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    // 3. Check for existing user
    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: 'An account with this email already exists.' 
      });
    }

    // 4. Hash password with 12 salt rounds
    const hashedPassword = await hashPassword(String(password));

    // 5. Create user awaiting approval
    const newStudent = new User({
      name: String(name).trim(),
      email: cleanEmail,
      password: hashedPassword,
      mobile: cleanMobile,
      department,
      year,
      role: 'STUDENT_COORDINATOR',
      registrationStatus: 'PENDING_APPROVAL',
      isActive: true
    });

    await newStudent.save();
    console.log("✅ Student registered successfully:", newStudent.email);

    return res.status(201).json({
      success: true,
      message: 'Registration submitted successfully! Your account is pending verification by the Head Officer / Admin.'
    });

  } catch (error) {
    console.error("❌ Registration Server Error:", error);
    return res.status(500).json({ 
      success: false, 
      message: error.message || 'Internal server error during registration.' 
    });
  }
};

// @desc    Unified Login (Single Email/Password Input, Dynamic Role Detection)
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const rawPassword = String(password);

    // Find user by email and explicitly include password hash for verification
    const user = await User.findOne({ email: cleanEmail }).select('+password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account has been deactivated. Contact Admin.' });
    }

    // Check password (handles SSO/Google accounts with null/unset local password safely)
    const isMatch = await comparePassword(rawPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // Block unapproved student accounts per spec
    if (user.role === 'STUDENT_COORDINATOR' && user.registrationStatus !== 'APPROVED') {
      return res.status(403).json({ 
        success: false, 
        message: `Account is ${user.registrationStatus.toLowerCase().replace('_', ' ')}. Please contact your Head Officer or Admin.` 
      });
    }

    // Generate JWT payload with role embedded
    const token = jwt.sign(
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

    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req));

    return res.json({
      success: true,
      token,
      role: user.role,
      name: user.name,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        assignedBatch: user.assignedBatch
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: 'Server error during authentication', error: error.message });
  }
};

// @desc    Get current authenticated user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    return res.json({ success: true, user });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Error fetching profile', error: error.message });
  }
};

const { OAuth2Client } = require('google-auth-library');
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID);

// @desc    Google OAuth Login
// @route   POST /api/auth/google
// @access  Public
const googleAuth = async (req, res) => {
  try {
    const { token } = req.body;
    
    // Determine audience based on env setup or allow any valid clientId from our project
    const clientId = process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID;
    
    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: clientId,
    });
    
    const payload = ticket.getPayload();
    const email = payload.email.toLowerCase().trim();

    // Database user check
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Access restricted. Your email is not registered in the institutional system registry. Contact Admin.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Contact Admin.',
      });
    }

    // Block unapproved student accounts per spec
    if (user.role === 'STUDENT_COORDINATOR' && user.registrationStatus !== 'APPROVED') {
      return res.status(403).json({ 
        success: false, 
        message: `Account is ${user.registrationStatus.toLowerCase().replace('_', ' ')}. Please contact your Head Officer or Admin.` 
      });
    }

    // Generate system JWT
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

    res.cookie(SESSION_COOKIE_NAME, appToken, getSessionCookieOptions(req));

    return res.status(200).json({
      success: true,
      token: appToken,
      role: user.role,
      name: user.name,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        assignedBatch: user.assignedBatch
      }
    });
  } catch (error) {
    console.error('Google auth error:', error);
    return res.status(400).json({ success: false, message: 'Google authentication failed', error: error.message });
  }
};

// @desc    Clear HttpOnly session cookie
// @route   POST /api/auth/logout
// @access  Public
const logout = (req, res) => {
  const { maxAge: _maxAge, ...clearOpts } = getSessionCookieOptions(req);
  res.clearCookie(SESSION_COOKIE_NAME, clearOpts);
  return res.status(200).json({ success: true, message: 'Session cleared cleanly' });
};

module.exports = { studentRegister, login, getMe, googleAuth, logout };
