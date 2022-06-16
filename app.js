const express = require('express');
const Gate = require('./src/Gate.js');
const app = express();

const port = 8080;

app.listen(port, function () {
    Gate.go('ETH_USDT', 4);
})