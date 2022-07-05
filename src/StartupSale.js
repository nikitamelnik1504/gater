const GateStartup = require('./GateStartup.js');

class StartupSale {

    start(exchange, currency, balance, amount_digits_after_comma, buy_depth, gain, _callback) {
        switch (exchange) {
            case 'Gate':
                let gate = new GateStartup(currency);

                const start = async () => {
                    const start_market_orders = await gate.getAllMarketOrders(buy_depth);
                    if (start_market_orders.length === 0) {
                        console.log(`${gate.getCurrentTime()} ` + `Startup didn't start yet!`);
                        start();
                    } else {
                        let buy_orders = gate.getMarketSellOrders(start_market_orders);
                        let buy_price = buy_orders[buy_depth][0];
                        let buy_amount = gate.getAvailableAmountToBuy(balance, buy_price, amount_digits_after_comma);

                        let deployed_buy_order = await gate.createBuyOrder(buy_amount, buy_price);

                        const makeSell = async () => {
                            deployed_buy_order = await gate.getOrder(deployed_buy_order.id);
                            if (deployed_buy_order === undefined || deployed_buy_order.status !== 'closed') {
                                makeSell();
                            } else {
                                const completed_buy_order = deployed_buy_order;

                                let sell_price = completed_buy_order.filledTotal / completed_buy_order.amount;
                                let sell_amount = completed_buy_order.amount - completed_buy_order.fee;
                                sell_price *= gain;

                                await gate.createSellOrder(sell_amount, sell_price);

                                let date = Date.now();

                                console.log(date);

                                (function makeSellAgain() {
                                    const cancelOrdersAndSellForLowerPrice = async () => {
                                        const canceled_orders = await gate.cancelAllOrders();

                                        if (canceled_orders === undefined) {
                                            cancelOrdersAndSellForLowerPrice();
                                            return;
                                        }

                                        // @todo Implement separate limit param.
                                        const end_market_orders = await gate.getAllMarketOrders(5);

                                        let buy_orders = gate.getMarketBuyOrders(end_market_orders);
                                        let sell_price = buy_orders[2][0];
                                        console.log(sell_price);
                                        console.log(sell_amount);

                                        gate.createSellOrder(sell_amount, sell_price).then(value => {
                                            _callback();
                                        });
                                    }

                                    if (Date.now() - date >= 3000) {
                                        console.log('yea')
                                        cancelOrdersAndSellForLowerPrice();
                                    } else {
                                        console.log(Date.now() - date);
                                        setTimeout(makeSellAgain, 500);
                                    }
                                }());
                            }
                        }

                        if (deployed_buy_order !== undefined) {
                            makeSell();
                        } else {
                            start();
                        }
                    }
                }
                start();
                break;
            case 'Huobi':
            case 'Kucoin':
                break;
        }
    }

}

module.exports = StartupSale;