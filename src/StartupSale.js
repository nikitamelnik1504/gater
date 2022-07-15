const GateStartup = require('./Startup/GateStartup.js');

class StartupSale {

    start(exchange, currency, balance, amount_digits_after_comma, buy_depth, gain, _callback) {
        switch (exchange) {
            case 'Gate':
                (new GateStartup()).run(currency, balance, amount_digits_after_comma, buy_depth, gain, _callback);
                break;
            case 'Huobi':
            case 'Kucoin':
                break;
        }
    }

}

module.exports = StartupSale;