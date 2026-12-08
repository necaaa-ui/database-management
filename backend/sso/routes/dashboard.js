const express = require('express');
const router = express.Router();
const { handleAlumniSSO, getSSORedirectLink } = require('../controller/sso.controller');

router.get('/sso', handleAlumniSSO);
router.get('/sso-url', getSSORedirectLink);

module.exports = router;
