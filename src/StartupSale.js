const GateStartup = require('./GateStartup.js');

class StartupSale {

    start(exchange, currency, balance) {
        switch (exchange) {
            case 'Gate':
                let gate = new GateStartup(currency);
                gate.getAllMarketOrders();
                break;
            case 'Huobi':
            case 'Kucoin':
                break;
        }
    }

}

module.exports = StartupSale;