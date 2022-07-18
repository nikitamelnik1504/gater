const {createLogger, format, transports} = require("winston");
const {combine, timestamp, printf} = format;
const moment = require("moment-timezone");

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
});

module.exports = logger;
