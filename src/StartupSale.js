const GateJob = require('./Job/GateJob.js');
const logger = require('./Logger/Logger.js');
const config = require('../config.json');

class StartupSale {

    start(exchange, new_currency, base_currency, balance) {
        logger.debug('StartupSale class executed, receiving arguments...');
        logger.debug({exchange, new_currency, base_currency, balance});

        switch (exchange) {
            case 'Gate':
                return (new GateJob(config.gate, new_currency, base_currency)).run(balance);
            case 'Huobi':
            case 'Kucoin':
                break;
        }
    }

}

module.exports = StartupSale;