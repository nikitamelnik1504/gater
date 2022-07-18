const express = require('express');
const StartupSale = require('./src/StartupSale.js');
const startup_config = require('./startup.json');
const {createLogger, format, transports} = require("winston");
const {combine, timestamp, printf} = format;
const app = express();
const moment = require("moment-timezone");

const port = 8080;

const logFormat = printf(({level, message, timestamp}) => {
    return `${level} (${timestamp}): ${JSON.stringify(message)}`;
});

const logger = createLogger({
    level: 'debug',
    format: combine(
        timestamp(),
        format.splat(),
        logFormat
    ),
    transports: [
        new transports.Console({level: 'info', format: format.combine(format.colorize(), logFormat)}),
        new transports.File({
            filename: 'logs/combined/' + moment().tz('Europe/Kiev').format('DD_MM_YYYY-HH_mm_ss') + '.log'
        }),
        new transports.File({
            filename: 'logs/error/' + 'error_' + moment().tz('Europe/Kiev').format('DD_MM_YYYY-HH_mm_ss') + '.log',
            level: 'error'
        })
    ]
})

app.listen(port, function () {
    logger.info('Script started');

    let exchange = new StartupSale();

    logger.debug('Received startup config...');
    logger.debug(startup_config);

    exchange.start(startup_config.exchange, startup_config.currency, startup_config.balance, startup_config.buy_depth).then(() => {
        process.exit(1);
    });
})
