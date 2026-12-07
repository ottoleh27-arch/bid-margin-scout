'use strict';
const { createApp } = require('./app');

const env = process.env;
const port = env.PORT || 3000;
createApp({ env }).listen(port, () => console.log('Bid Margin Scout on port ' + port));
