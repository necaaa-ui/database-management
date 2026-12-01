const mongoose = require('mongoose');
const { hashPassword, isBcryptHash, comparePassword } = require('../utils/password');

const sanitizeUserTransform = (_doc, ret) => {
  delete ret.password;
  return ret;
};

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  // Optional to support Google OAuth / SSO-only accounts; excluded from queries by default
  password: { type: String, required: false, default: null, select: false },
  mobile: { type: String, required: true, trim: true, default: '+910000000000' },
  department: { type: String, required: true, default: 'CSE' },
  year: { type: String, required: true, default: '3rd Year' },
  role: { 
    type: String, 
    enum: ['STUDENT_COORDINATOR', 'STAFF_COORDINATOR', 'CHAMBER_BACK_OFFICER', 'HEAD_OFFICER', 'ADMIN'],
    default: 'STUDENT_COORDINATOR' 
  },
  registrationStatus: {
    type: String,
    enum: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED'],
    default: 'PENDING_APPROVAL',
    index: true
  },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvalDate: Date,
  assignedBatch: [String],
  isActive: { type: Boolean, default: true }
}, {
  timestamps: true,
  toJSON: { transform: sanitizeUserTransform },
  toObject: { transform: sanitizeUserTransform }
});

userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  if (isBcryptHash(this.password)) return next();
  this.password = await hashPassword(this.password);
  next();
});

userSchema.pre('findOneAndUpdate', async function (next) {
  const update = this.getUpdate();
  if (!update) return next();

  const directPassword = update.password;
  const setPassword = update.$set && update.$set.password;
  const targetPassword = directPassword !== undefined ? directPassword : setPassword;

  if (typeof targetPassword === 'string' && targetPassword.length > 0 && !isBcryptHash(targetPassword)) {
    const hashed = await hashPassword(targetPassword);
    if (directPassword !== undefined) update.password = hashed;
    if (update.$set && update.$set.password !== undefined) update.$set.password = hashed;
  }

  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return comparePassword(candidatePassword, this.password);
};

module.exports = mongoose.models.User || mongoose.model('User', userSchema);
