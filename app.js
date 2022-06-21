const express = require('express');
const StartupSale = require('./src/StartupSale.js');
const app = express();

const port = 8080;

app.listen(port, function () {
    let exchange = new StartupSale();
    exchange.start('Gate', 'ETH_USDT', 2, 4, 0, 1.003, function () {
        process.exit(1);
    });
})
