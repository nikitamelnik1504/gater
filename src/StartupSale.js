const GateStartup = require('./GateStartup.js');

class StartupSale {

    start(exchange, currency, balance, amount_digits_after_comma, buy_depth, gain, _callback) {
        switch (exchange) {
            case 'Gate':
                let gate = new GateStartup(currency);
                let date = Date.now();

                const getStartupSaleStart = () => {
                    gate.getAllMarketOrders(buy_depth).then(all_orders => {
                        if (gate.getMarketBuyOrders(all_orders).length === 0) {
                            console.log(`${gate.getCurrentTime()} ` + `Startup didn't start yet!`);
                            getStartupSaleStart();
                        } else {
                            let buy_orders = gate.getMarketSellOrders(all_orders);
                            let buy_price = buy_orders[buy_depth][0];
                            let buy_amount = gate.getAvailableAmountToBuy(balance, buy_price, amount_digits_after_comma);

                            gate.createBuyOrder(buy_amount, buy_price).then(buy_order => {
                                const getCompletedOrder = () => {
                                    gate.getOrder(buy_order.id).then(order => {
                                        if (order === undefined || order.status !== 'closed') {
                                            getCompletedOrder();
                                        } else {
                                            let sell_price = order.filledTotal / order.amount;
                                            let sell_amount = order.amount - order.fee;
                                            sell_price *= gain;

                                            gate.createSellOrder(sell_amount, sell_price).then(value => {
                                                _callback();
                                            });

                                            (function test() {
                                                if (Date.now() - date >= 3000) {
                                                    console.log('3 sec');

                                                    const cancelledOrders = () => {
                                                        gate.cancelAllOrders().then(order => {
                                                            if (order === undefined || order.status !== 'cancelled') {
                                                                cancelledOrders();
                                                            }
                                                        });
                                                    }

                                                } else {
                                                    setTimeout(test, 100);
                                                }
                                            }());
                                        }
                                    });
                                }

                                if (buy_order !== undefined) {
                                    getCompletedOrder();
                                } else {
                                    getStartupSaleStart();
                                }
                            });
                        }
                    });
                }
                getStartupSaleStart();
                break;
            case 'Huobi':
            case 'Kucoin':
                break;
        }
    }

}

module.exports = StartupSale;