const GateStartup = require('./GateStartup.js');

class StartupSale {

    start(exchange, currency, balance, amount_digits_after_comma) {
        switch (exchange) {
            case 'Gate':
                let gate = new GateStartup(currency);
                let orders = gate.getAllMarketOrders();

                orders.then(all_orders => {
                    let buy_orders = gate.getMarketBuyOrders(all_orders);
                    let buy_price = buy_orders[3][0];
                    let buy_amount = gate.getAvailableAmountToBuy(balance, buy_price, amount_digits_after_comma);

                    gate.createBuyOrder(buy_amount, buy_price).then(buy_order => {
                        if (buy_order !== undefined) {
                            const getCompletedOrder = () => {
                                gate.getOrder(buy_order.id).then(order => {
                                    if (order.status !== 'closed') {
                                        getCompletedOrder();
                                    } else {
                                        let sell_amount = order.amount - order.fee;
                                        let sell_price = order.price * 1.001;

                                        gate.createSellOrder(sell_amount, sell_price).then();
                                    }
                                });
                            }
                            getCompletedOrder();
                        }
                    });
                });
                break;
            case 'Huobi':
            case 'Kucoin':
                break;
        }
    }

}

module.exports = StartupSale;