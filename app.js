const express = require('express');
const StartupSale = require('./src/StartupSale.js');
const startup_config = require('./startup.json');
const logger = require('./src/Logger/Logger.js');

const app = express();
const port = 8080;

app.listen(port, function () {
    logger.info('Script successfully started.');

    let exchange = new StartupSale();

    logger.debug('Received startup config...');
    logger.debug(startup_config);

    exchange.start(startup_config.exchange, startup_config.currency, startup_config.balance, startup_config.buy_depth).then(() => {
        logger.on('finish', function (info) {
            process.exit(1);
        });

        logger.end();
    });
})
