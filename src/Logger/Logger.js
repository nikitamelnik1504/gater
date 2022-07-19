const {createLogger, format, transports, config} = require("winston");
const {combine, timestamp, printf} = format;
const moment = require("moment-timezone");

const formatAxiosResponse = (response) => {
    if ((typeof response) !== "object") {
        return response;
    }

    if (response['request'] !== undefined && response['status'] !== undefined && response['headers'] !== undefined) {
        delete response['request'];
        return response;
    }

    if (response['response'] !== undefined && response['response']['request'] !== undefined) {
        delete response['response']['request'];
        return response;
    }

    return response;
};

const logFormat = printf(({level, message, timestamp}) => {
    message = formatAxiosResponse(message);
    return `${level} (${timestamp}): ${message}`;
});

const logger = createLogger({
    level: 'debug',
    levels: config.syslog.levels,
    format: combine(
        timestamp(),
        format.splat(),
        logFormat
    ),
    transports: [
        new transports.Console({level: 'info', format: format.combine(format.colorize(), logFormat)}),
        new transports.File({
            filename: 'logs/combined/' + moment().tz('Europe/Kiev').format('DD_MM_YYYY-HH_mm_ss') + '.log',
            format: combine(format.json())
        }),
        new transports.File({
            filename: 'logs/error/' + 'error_' + moment().tz('Europe/Kiev').format('DD_MM_YYYY-HH_mm_ss') + '.log',
            level: 'error',
            format: combine(format.json())
        })
    ],
});

module.exports = logger;
