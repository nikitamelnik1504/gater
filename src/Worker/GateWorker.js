const logger = require('../Logger/Logger.js');
const GateService = require("../Service/GateService.js");

class GateWorker {

    gateService;

    constructor(currency) {
        this.gateService = new GateService(currency);
    }

    async deployBuyOrder(balance, buy_depth) {
        logger.notice('Buy process has been started.');
        const start_market_orders = await this.gateService.getAllMarketOrders(buy_depth, true).then(result => result, error => {
            logger.warning("Orders weren't loaded. Restarting...");
            return false;
        });

        if (start_market_orders === false) {
            return this.deployBuyOrder(balance, buy_depth);
        }

        logger.info('Loaded market orders.');
        logger.debug(start_market_orders);

        const start_market_buy_orders = this.gateService.getMarketBuyOrders(start_market_orders);

        if (start_market_buy_orders.length === 0) {
            logger.notice(`Startup didn't start yet!`);
            return this.deployBuyOrder(balance, buy_depth);
        }

        let buy_orders = this.gateService.getMarketSellOrders(start_market_orders);
        let buy_price = parseFloat(buy_orders[buy_depth][0]);
        logger.info(`Buy price selected ${buy_price}.`);

        let buy_amount = this.gateService.getAvailableAmountToBuy(balance, buy_price);
        logger.info(`Calculated amount to buy: ${buy_amount}.`);

        logger.notice('Buy order place process has been started. Please wait...');

        let deployed_buy_order = await this.gateService.createBuyOrder(buy_amount, buy_price, true).then(result => result, error => {
            logger.warning("Buy order wasn't deployed. Restarting...");
            return false;
        });

        if (deployed_buy_order === false) {
            return this.deployBuyOrder(balance, buy_depth);
        }

        logger.info('Order deployed successfully. Waiting for completion...');
        logger.debug(deployed_buy_order);

        return deployed_buy_order;
    }

    async completeBuyOrder(order, validation_delay) {
        logger.notice('Loading deployed buy order...');
        const result = await new Promise((resolve) => {
            setTimeout(async () => {
                await this.gateService.getOrder(order.id, true).then(result => {
                    resolve(result);
                }, error => {
                    logger.warning("Deployed order wasn't loaded. Trying again...");
                    resolve(false);
                });
            }, validation_delay);
        });

        if (result === false) {
            return this.completeBuyOrder(order, validation_delay);
        }

        logger.info('Deployed order loaded successfully.');
        logger.debug(result);

        if (result.status !== 'closed') {
            // @todo !!!IMPORTANT. Check for percent of completed order.
            return this.cancelBuyOrder(result);
        }

        return result;
    }

    async cancelBuyOrder(order) {
        const canceled_order = await this.gateService.cancelOrder(order.id, true).then(result => result, error => {
            this.cancelBuyOrder(order);
        });
        logger.warning('Canceled buy order cause not full-filled. Getting filled part...');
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
        }

        logger.info('Canceled empty order.');
        return canceled_order;
    }

}

module.exports = GateWorker;
