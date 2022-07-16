const GateStartup = require('./Startup/GateStartup.js');

class StartupSale {

    start(exchange, currency, balance, amount_digits_after_comma, buy_depth) {
        switch (exchange) {
            case 'Gate':
                return (new GateStartup(currency)).run(balance, amount_digits_after_comma, buy_depth);
            case 'Huobi':
            case 'Kucoin':
                break;
        }
    }

}

module.exports = StartupSale;