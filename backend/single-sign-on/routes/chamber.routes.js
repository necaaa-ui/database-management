const express = require('express');
const router = express.Router();
const { handleChamberSSO, getSSORedirectLink } = require('../controller/chamber.controller');

router.get('/sso', handleChamberSSO);
router.get('/sso-url', getSSORedirectLink);

module.exports = router;
