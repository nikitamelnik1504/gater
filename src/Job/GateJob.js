const GateService = require('../Service/GateService.js');
const Worker = require('../Worker/GateWorker.js');
const logger = require('../Logger/Logger.js');

class GateJob {

    worker;

    constructor(currency) {
        this.worker = new Worker(currency);
        logger.info(`Starting startup work for ${currency} pair.`);
    }

    async run(balance, buy_depth) {
        const completed_buy_order = await this.startBuy(balance, buy_depth);
        return this.startSell(completed_buy_order);
    }

    async startBuy(balance, buy_depth) {
        const deployed_buy_order = await this.worker.deployBuyOrder(balance, buy_depth);

        if (deployed_buy_order.status === 'closed') {
            logger.info('Congrats! Buy order completed.');
            return deployed_buy_order;
        }

        const completed_buy_order = await this.worker.completeBuyOrder(deployed_buy_order, 1000);

        if (completed_buy_order.status === 'cancelled') {
            return this.startBuy(balance, buy_depth);
        }

        if (completed_buy_order.status === 'modified') {
            // @todo Might be multi-async closure call.
            logger.info('Congrats! Buy order completed.');
            return completed_buy_order;
        }

        logger.info('Congrats! Buy order completed.');
        return completed_buy_order;
    }

    async startSell(order) {
        const deployed_sell_order = await this.worker.deploySellOrder(order);

        if (deployed_sell_order.status === 'closed') {
            logger.info('Yeeeeaahhh! Sell completed!!! Have a nice day! P.S. Lorem)');
            return true;
        }

        const completed_sell_order = await this.worker.completeSellOrder(order, 1000);

        if (completed_sell_order.status === 'cancelled') {
            return this.startSell(order);
        }

        if (completed_sell_order.status === 'modified') {
            // @todo Might be multi-async closure call.
            logger.info('Congrats! Buy order completed.');

            // @todo IMPORTANT! Fix price from newly generated price order.
            return this.startSell(completed_sell_order);
        }

        logger.info('Yeeeeaahhh! Sell completed!!! Have a nice day! P.S. Lorem)');
        return true;
    }

}

module.exports = GateJob;