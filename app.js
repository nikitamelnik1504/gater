const express = require('express');
const StartupSale = require('./src/StartupSale.js');
const app = express();

const port = 8080;

app.listen(port, function () {
    let exchange = new StartupSale();
    exchange.start('Gate', 'REVOLAND_USDT', 10, 4, 3, 1.05);
})
