const GateStartup = require('./GateStartup.js');

class StartupSale {

    start(exchange, currency, balance, amount_digits_after_comma) {
        switch (exchange) {
            case 'Gate':
                let gate = new GateStartup(currency);
                let orders = gate.getAllMarketOrders();
                orders.then(all_orders => {
                    let buy_orders = gate.getMarketBuyOrders(all_orders);
                    let buy_price = buy_orders[0][0];
                    let buy_amount = gate.getAvailableAmountToBuy(balance, buy_price, amount_digits_after_comma);

                    gate.createBuyOrder(buy_amount, buy_price).then(buy_order => {
                        if (buy_order !== undefined) {
                            const getCompletedOrder = () => {
                                gate.getOrder(buy_order.id).then(order => {
                                    console.log(order);
                                    if (order.status !== 'closed') {
                                        getCompletedOrder();
                                    } else {
                                        // let order_amount = completed_order.amount - completed_order.fee;
                                        // let highest_price = completed_order.price * 1.003;
                                        // createOrder(spot_api, currency_pair, 'sell', order_amount, highest_price).then(sell_order => {
                                        //     logOrder('create', sell_order);
                                        // });
                                    }
                                });
                            }
                            getCompletedOrder();
                        }
                    });


                    let sell_orders = gate.getMarketSellOrders(all_orders);
                    let the_best_sell_price = sell_orders[0][0];
                });
                break;
            case 'Huobi':
            case 'Kucoin':
                break;
        }
    }

}

module.exports = StartupSale;