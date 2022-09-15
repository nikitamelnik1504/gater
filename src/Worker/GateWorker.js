const logger = require('../Logger/Logger.js');
const GateService = require("../Service/GateService.js");
const {promisify} = require('util');

class GateWorker {

    gateService;

    constructor(new_currency, base_currency) {
        this.gateService = new GateService(new_currency, base_currency);
    }

    async getSaleStart(timeout) {
        const start_market_orders = await this.gateService.getAllMarketOrders(1).then(result => result, error => {
            logger.warning("Orders weren't loaded. Restarting...");
            return false;
        });

        if (start_market_orders === false) {
            return this.getSaleStart(timeout);
        }

        if (start_market_orders === undefined || start_market_orders.bids === undefined || start_market_orders.asks === undefined) {
            return this.getSaleStart(timeout);
        }

        const start_market_buy_orders = this.gateService.getMarketBuyOrders(start_market_orders);

        if (start_market_buy_orders.length === 0) {
            logger.notice(`Startup project didn't start yet!`);
            return this.getSaleStart(timeout);
        }

        logger.info('Startup project has been started!');
        logger.info('Waiting for timeout...');

        // Delay before first buy action.
        return promisify(setTimeout)(timeout);
    }

    async deployBuyOrder(balance, opts = {
        market_orders: {depth: 5, bids: {offset: 0}, asks: {offset: 0}, force: {force: false, count: 0}},
        order: {
            gain: 1, force: {force: false, count: 0}
        },
    }) {
        logger.notice('Buy process has been started.');
        const market_orders = await this.gateService.getAllMarketOrders(opts.market_orders.depth, opts.market_orders.force).then(result => result, error => {
            return false;
        });

        if (market_orders === false || market_orders === undefined || market_orders.bids === undefined || market_orders.asks === undefined) { // @todo Catch 502 error in single request method.
            return this.deployBuyOrder(balance, opts);
        }

        let buy_orders = this.gateService.getMarketBuyOrders(market_orders); // @todo Temporary math please be careful.
        let sell_orders = this.gateService.getMarketSellOrders(market_orders);

        if (buy_orders[opts.market_orders.bids.offset] === undefined || buy_orders[opts.market_orders.bids.offset][0] === undefined) {
            return this.deployBuyOrder(balance, opts);
        }

        let min_price_in_range = parseFloat(buy_orders[opts.market_orders.bids.offset][0]).toFixed(14);
        let max_price_in_range = parseFloat(sell_orders[opts.market_orders.asks.offset][0]).toFixed(14);
        let price_range = (max_price_in_range - min_price_in_range).toFixed(14);

        let buy_price = parseFloat(+min_price_in_range + +(price_range * opts.order.gain)).toFixed(14); // @todo Temporary math please be careful.
        logger.info(`Buy price selected ${buy_price}.`);

        let buy_amount = this.gateService.getAvailableAmountToBuy(balance, buy_price);
        logger.info(`Calculated amount to buy: ${buy_amount}.`);

        logger.notice('Buy order place process has been started. Please wait...');

        let deployed_buy_order = await this.gateService.createBuyOrder(buy_amount, buy_price, opts.order.force).then(result => result, error => {
            logger.warning("Buy order wasn't deployed. Restarting...");
            return false;
        });

        if (deployed_buy_order === false) {
            return this.deployBuyOrder(balance, opts);
        }

        logger.info('Order deployed successfully. Waiting for completion...');
        logger.debug(deployed_buy_order);

        return {order: deployed_buy_order, price: {range: price_range, base: min_price_in_range}};
    }

    async completeBuyOrder(order, opts = {
        check: {
            interval: 500, timeout: 1500, force: {force: false, count: 0},
        }, cancel: {force: {force: false, count: 0}}
    }) {
        logger.notice('Loading deployed buy order...');
        const result = await new Promise((resolve) => {
            let time_spent = 0;
            const timer = setInterval(() => {
                this.gateService.getOrder(order.id, opts.check.force).then(result => {
                    if (result.status === 'closed' || time_spent >= opts.check.timeout) {
                        resolve(result);
                        clearInterval(timer);
                    }
                }, error => {
                    logger.warning("Deployed buy order wasn't loaded. Trying again...");
                    if (time_spent >= opts.check.timeout) {
                        time_spent -= opts.check.interval; // Adds additional ms to reload order. 502 Error case.
                    }
                });
                time_spent += opts.check.interval;
            }, opts.check.interval);
        });

        logger.debug(result);

        if (result.status !== 'closed') {
            logger.warning('Buy order was not completed. Cancellation process has been started...');
            return this.cancelBuyOrder(result, opts.cancel.force);
        }

        return {order: result};
    }

    async cancelBuyOrder(order, force = {force: false, count: 0}) {
        const canceled_order = await this.gateService.cancelOrder(order.id, force).then(result => result, error => { // @todo !IMPORTANT Verify order cancellation.
            // Check if order wasn't completed while cancel process started.
            if (error.response !== undefined && error.response.status === 404) {
                logger.error('Order was completed while cancellation process was running.');
                order.status = 'closed';
                order.fee = order.amount * 0.003;
                return order;
            }

            return false;
        });

        if (canceled_order === false) {
            return this.cancelBuyOrder(order, force);
        }

        if (canceled_order.status === 'closed') {
            logger.debug(canceled_order);
            return {order: canceled_order};
        }

        logger.notice('Canceled buy order cause not full-filled. Getting filled part...');
        logger.debug(canceled_order);

        // Check if order was filled partially.
        if (canceled_order.amount !== canceled_order.left) {
            const already_filled = canceled_order.amount - canceled_order.left;
            const completed_balance = already_filled * canceled_order.price;
            if (completed_balance > 1) {
                logger.info('Modified canceled order to sell filled amount.');
                canceled_order.status = 'modified';
                canceled_order.amount = already_filled;
                return {order: canceled_order};
            }
        }

        logger.info('Canceled empty buy order.');
        return {order: canceled_order};
    }

    async deploySellOrder(order, price, opts = {
        success_order: {
            gain: 1,
            force: {
                force: false,
                count: 0
            }
        },
        canceled_order: {
            gain: 1, market_orders: {
                depth: 0, side: 'buy', offset: 5, force: {
                    force: false, count: 0
                },
            }
        }
    }, canceled = false) { // @todo Implement opts = {} argument for different sell ways.
        logger.notice('Sell process has been started.');

        let max_sell_price;
        if (canceled === true) {
            const market_orders = await this.gateService.getAllMarketOrders(opts.canceled_order.market_orders.offset, opts.canceled_order.market_orders.force); // @todo Validate 502 error.
            const market_buy_orders = this.gateService.getMarketBuyOrders(market_orders);
            const market_sell_orders = this.gateService.getMarketSellOrders(market_orders);

            let min_price_in_range = parseFloat(market_buy_orders[opts.canceled_order.market_orders.depth][0]).toFixed(14);
            let max_price_in_range = parseFloat(market_sell_orders[opts.canceled_order.market_orders.depth][0]).toFixed(14);
            let price_range = (max_price_in_range - min_price_in_range).toFixed(14);

            order.price = min_price_in_range;
            max_sell_price = (+order.price + +(price_range * parseFloat(opts.canceled_order.gain))).toFixed(14);
        } else {
            max_sell_price = (+price.base + +(price.range * parseFloat(opts.success_order.gain))).toFixed(14);
        }

        logger.info(`New sell price calculated ${max_sell_price}`);

        logger.debug(max_sell_price);

        let sell_amount = order.amount - order.fee; // @todo Fee could be lowest on canceled.
        logger.info(`Calculated possible amount of crypto to sell (including fee) ${sell_amount}.`);

        logger.notice('Sell order place process has been started. Please wait...');
        const deployed_sell_order = await this.gateService.createSellOrder(sell_amount, max_sell_price, opts.success_order.force).then(result => result, error => {
            logger.warning("Sell order wasn't deployed. Trying again...");
            return false;
        });

        if (deployed_sell_order === false) {
            // @todo Update timeout for max sell price.
            return this.deploySellOrder(order, price, opts, canceled);
        }

        logger.info('Order placed successfully. Waiting for completion...');
        logger.debug(deployed_sell_order);

        return deployed_sell_order;
    }

    async completeSellOrder(order, opts = {
        check: {
            interval: 500, timeout: 1500, force: {force: false, count: 0},
        }, cancel: {force: {force: false, count: 0}}
    }) {
        // @todo Check for current completion percentage.
        logger.notice('Loading deployed sell order...');
        const result = await new Promise((resolve) => {
            let time_spent = 0;
            const timer = setInterval(() => {
                this.gateService.getOrder(order.id, opts.check.force).then(result => {
                    if (result.status === 'closed' || time_spent >= opts.check.timeout) {
                        resolve(result);
                        clearInterval(timer);
                    }
                }, error => {
                    logger.warning("Deployed sell order wasn't loaded. Trying again...");
                    if (time_spent >= opts.check.timeout) {
                        time_spent -= opts.check.interval; // Adds additional ms to reload order. 502 Error case.
                    }
                });
                time_spent += opts.check.interval
            }, opts.check.interval);
        });

        logger.debug(result);

        if (result.status !== 'closed') {
            logger.warning('Sell order was not completed. Cancellation process has been started...');
            return this.cancelSellOrder(order, opts.cancel.force);
        }

        return result;
    }

    async cancelSellOrder(order, force = {force: false, count: 0}) {
        const canceled_order = await this.gateService.cancelOrder(order.id, force).then(result => result, error => {
            // Check if order wasn't completed while cancel process started.
            if (error.response !== undefined && error.response.status === 404) {
                logger.info('Order was completed while cancellation process was running.');
                order.status = 'closed';
                return order;
            }

            return false;
        });

        if (canceled_order === false) {
            return this.cancelSellOrder(order, force);
        }

        if (canceled_order.status === 'closed') {
            return canceled_order;
        }

        logger.warning('Canceled sell order cause not full-filled. Getting filled part...');
        logger.debug(canceled_order);

        // Check if order was filled partially.
        if (canceled_order.amount !== canceled_order.left) {
            const already_filled = canceled_order.amount - canceled_order.left;
            const completed_balance = already_filled * canceled_order.price;
            if (completed_balance > 1) {
                logger.info('Modified canceled order to sell filled amount.');
                canceled_order.status = 'modified';
                canceled_order.amount = already_filled;
                return canceled_order;
            }
        } else {
            logger.info('Canceled empty sell order.');
        }

        return canceled_order;
    }

    async getOriginalBalance() {
        const result = await this.gateService.getOriginalBalance();
        logger.debug(result);

        if (result === undefined || result[0] === undefined || result[0].available === undefined) {
            return this.getOriginalBalance();
        }

        logger.info(`Received spot balance: ${result[0].available} ${this.gateService.baseCurrency}.`);
        return result[0].available;
    }

    async getTokenBalance() {
        const result = await this.gateService.getTokenBalance();
        logger.debug(result);

        if (result === undefined || result[0] === undefined || result[0].available === undefined) {
            return this.getTokenBalance();
        }

        logger.info(`Received spot balance: ${result[0].available} ${this.gateService.newCurrency}.`);
        return result[0].available;
    }

    async getMaxSellPrice(buy_price, min_price_gain, interval) {
        return new Promise((resolve) => {
            logger.notice('Waiting for best price to sell...');
            const timer = setInterval(async () => {
                const market_orders = await this.gateService.getAllMarketOrders(5, true).then(result => result, error => {
                    return false;
                });

                if (market_orders === false) {
                    return;
                }

                logger.info('Market orders received successfully.');
                logger.debug(market_orders);
                const market_buy_orders = this.gateService.getMarketBuyOrders(market_orders);

                if (this.calculatePercentOf(market_buy_orders[0][0] - buy_price, buy_price) < min_price_gain) {
                    clearInterval(timer);
                    logger.info(`The best sell price detected: ${market_buy_orders[0][0]}.`);
                    resolve(market_buy_orders[0][0]);
                }
            }, interval);
        });
    }

    calculatePercentOf(numA, numB) {
        return parseFloat(((numA / numB) * 100).toFixed(4));
    }

}

module.exports = GateWorker;
