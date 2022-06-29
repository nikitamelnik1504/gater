const express = require('express');
const StartupSale = require('./StartupSaleTest.js');
const app = express();

const port = 8080;

app.listen(port, function () {
    let exchange = new StartupSale();
    exchange.start('Gate', 'TEDDY_USDT', 10, 1, 1, 1.05, function () {
        process.exit(1);
    });
})
