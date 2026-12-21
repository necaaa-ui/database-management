const { handleChamberSSO, getSSORedirectLink } = require('../../single-sign-on/controller/chamber.controller');

module.exports = {
  getSSORedirectLink,
  handleAlumniSSO: handleChamberSSO
};
