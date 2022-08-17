const Worker = require('../Worker/GateWorker.js');
const logger = require('../Logger/Logger.js');

class GateJob {

    worker;
    config;

    constructor(config, currency) {
        this.config = config;
        this.worker = new Worker(currency);
        logger.info(`Starting startup work for ${currency} pair.`);
    }

    async run(balance) { // @todo Implement opts for buy and sell process.
        await this.waitForSaleStart(this.config.timeout_after_first_buy);
        const completed_buy_order = await this.startBuy(balance, this.config.buy);
        return this.startSell(completed_buy_order, this.config.sell);
    }

    async waitForSaleStart(timeout) {
        return this.worker.getSaleStart(timeout);
    }

    async startBuy(balance, buy_config) {
        const deployed_buy_order = await this.worker.deployBuyOrder(balance, buy_config.start.depth_from_bids, buy_config.start.gain);

        if (deployed_buy_order.status === 'closed') {
            logger.info('Congrats! Buy order completed.');
            return deployed_buy_order;
        }

        const completed_buy_order = await this.worker.completeBuyOrder(deployed_buy_order, buy_config.start.completion_timeout, buy_config.start.order_status_load_interval);

        if (completed_buy_order.status === 'cancelled') {
            return this.startBuy(balance, buy_config);
        }

        if (completed_buy_order.status === 'modified') {
            // @todo Might be multi-async closure call.
            logger.info('Congrats! Buy order completed.');
            return completed_buy_order;
        }

        logger.info('Congrats! Buy order completed.');
        return completed_buy_order;
    }

    async startSell(order, sell_config, canceled = false) {
        const deployed_sell_order = await this.worker.deploySellOrder(order, false, sell_config.start.gain, sell_config.canceled.gain, canceled);

        if (deployed_sell_order.status === 'closed') {
            logger.info('Yeeeeaahhh! Sell completed!!! Have a nice day! P.S. Lorem)');
            return true;
        }

        const completed_sell_order = await this.worker.completeSellOrder(deployed_sell_order, sell_config.start.completion_timeout, sell_config.start.order_status_load_interval);

        if (completed_sell_order.status === 'cancelled') {
            // @todo Implement low price variant.
            return this.startSell(order, sell_config, true);
        }

        if (completed_sell_order.status === 'modified') {
            // @todo Might be multi-async closure call.
            logger.info('Congrats! Sell order partially completed.');

            // We are using canceled to sell for current market price.
            return this.startSell(completed_sell_order, sell_config, true);
        }

        logger.info('Yeeeeaahhh! Sell completed!!! Have a nice day! P.S. Lorem)');
        return true;
    }

}

module.exports = GateJob;