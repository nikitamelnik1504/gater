const GateStartup = require('./Startup/GateStartup.js');
const logger = require('./Logger/Logger.js');

class StartupSale {

    start(exchange, currency, balance, buy_depth) {
        logger.debug('StartupSale class executed, receiving arguments...');
        logger.debug({exchange, currency, balance, buy_depth});

        switch (exchange) {
            case 'Gate':
                return (new GateStartup(currency)).run(balance, buy_depth);
            case 'Huobi':
            case 'Kucoin':
                break;
        }
    }

}

module.exports = StartupSale;