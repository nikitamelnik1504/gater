const express = require('express');
const StartupSale = require('./src/StartupSale.js');
const startup_config = require('./startup.json');
const app = express();

const port = 8080;

app.listen(port, function () {
    let exchange = new StartupSale();
    exchange.start(startup_config.exchange, startup_config.currency, startup_config.balance, startup_config.amount_digits_after_comma, startup_config.buy_depth, startup_config.gain, function () {
        process.exit(1);
    });
})
