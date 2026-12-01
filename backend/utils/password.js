const bcrypt = require('bcryptjs');

const SALT_ROUNDS = 12;
const BCRYPT_PREFIX_REGEX = /^\$2[aby]\$\d{2}\$/;

/**
 * Checks whether a value is already a valid bcrypt hash ($2a$, $2b$, or $2y$).
 */
const isBcryptHash = (value) => {
  return typeof value === 'string' && BCRYPT_PREFIX_REGEX.test(value);
};

/**
 * Hashes a plaintext password using bcryptjs with 12 salt rounds.
 * Avoids double-hashing if the input is already a valid bcrypt hash.
 */
const hashPassword = async (plainPassword) => {
  if (typeof plainPassword !== 'string' || plainPassword.length === 0) {
    throw new Error('Password must be a non-empty string');
  }
  if (isBcryptHash(plainPassword)) {
    return plainPassword;
  }
  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  return bcrypt.hash(plainPassword, salt);
};

/**
 * Compares a plaintext candidate password against a stored bcrypt hash.
 * Returns false cleanly when the account has no local password (e.g., Google OAuth / SSO).
 */
const comparePassword = async (candidatePassword, storedHash) => {
  if (typeof candidatePassword !== 'string' || candidatePassword.length === 0) {
    return false;
  }
  if (typeof storedHash !== 'string' || storedHash.length === 0) {
    return false;
  }
  return bcrypt.compare(candidatePassword, storedHash);
};

module.exports = {
  SALT_ROUNDS,
  BCRYPT_PREFIX_REGEX,
  isBcryptHash,
  hashPassword,
  comparePassword
};
