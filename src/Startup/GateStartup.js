const GateExchange = require('../Exchange/GateExchange.js');

class GateStartup {

    gate;

    constructor(currency) {
        this.gate = new GateExchange(currency);
    }

    async run(balance, amount_digits_after_comma, buy_depth, gain, _callback) {
        const globalObject = this;

        await (async function makeSell() {
            const completed_buy_order = await globalObject.buyNewToken(balance, amount_digits_after_comma, buy_depth);

            let sell_price = completed_buy_order.filledTotal / completed_buy_order.amount;
            let sell_amount = completed_buy_order.amount - completed_buy_order.fee;
            sell_price *= gain;

            await globalObject.gate.createSellOrder(sell_amount, sell_price);

            let date = Date.now();

            console.log(date);

            (function makeSellAgain() {
                const cancelOrdersAndSellForLowerPrice = async () => {
                    const canceled_orders = await globalObject.gate.cancelAllOrders();

                    if (canceled_orders === undefined) {
                        return cancelOrdersAndSellForLowerPrice();
                    }

                    // @todo Implement separate limit param.
                    const end_market_orders = await globalObject.gate.getAllMarketOrders(5, true);

                    let buy_orders = globalObject.gate.getMarketBuyOrders(end_market_orders);
                    let sell_price = buy_orders[2][0];
                    console.log(sell_price);
                    console.log(sell_amount);

                    globalObject.gate.createSellOrder(sell_amount, sell_price, true).then(value => {
                        _callback();
                    });
                }

                if (Date.now() - date >= 3000) {
                    console.log('yea');
                    return cancelOrdersAndSellForLowerPrice();
                }

                console.log(Date.now() - date);
                setTimeout(makeSellAgain, 500);
            }());
        }());
    }

    async buyNewToken(balance, amount_digits_after_comma, buy_depth) {
        const start_market_orders = await this.gate.getAllMarketOrders(buy_depth, true);
        const start_market_buy_orders = this.gate.getMarketBuyOrders(start_market_orders);

        if (start_market_buy_orders.length === 0) {
            console.log(`${this.gate.getCurrentTime()} ` + `Startup didn't start yet!`);
            return this.buyNewToken(balance, amount_digits_after_comma, buy_depth);
        }

        let buy_orders = this.gate.getMarketSellOrders(start_market_orders);
        let buy_price = buy_orders[buy_depth][0];
        let buy_amount = this.gate.getAvailableAmountToBuy(balance, buy_price, amount_digits_after_comma);

        let deployed_buy_order = await this.gate.createBuyOrder(buy_amount, buy_price, true);

        if (deployed_buy_order === undefined) {
            return this.buyNewToken(balance, amount_digits_after_comma, buy_depth);
        }

        deployed_buy_order = await this.gate.getOrder(deployed_buy_order.id, true);
        if (deployed_buy_order === undefined || deployed_buy_order.status !== 'closed') {
            return this.buyNewToken(balance, amount_digits_after_comma, buy_depth);
        }

        return deployed_buy_order;
    }

}

module.exports = GateStartup;