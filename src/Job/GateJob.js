const Worker = require('../Worker/GateWorker.js');
const logger = require('../Logger/Logger.js');

class GateJob {

    worker;
    config;

    constructor(config, new_currency, base_currency) {
        this.config = config;
        this.worker = new Worker(new_currency, base_currency);
        logger.info(`Starting startup work for ${new_currency}_${base_currency} pair.`);
    }

    async run(balance) { // @todo Implement opts for buy and sell process.
        let start_balance = await this.worker.getOriginalBalance();

        try {
            this.validateBalance(start_balance, balance);
        } catch (error) {
            return logger.error(error.message);
        }

        try {
            await this.waitForSaleStart(this.config.timeout_after_first_buy);
        } catch (error) {
            return logger.error(error.message);
        }

        const completed_buy_order = await this.startBuy(balance, this.config.buy);
        if (completed_buy_order === false) {
            logger.info(`Very danger startup execution. We had to stop tries(. Please don't try to run script again!`);
            return;
        }

        await this.startSell(completed_buy_order.order, completed_buy_order.price, this.config.sell);

        let new_balance = await this.worker.getOriginalBalance();
        let profit = new_balance - start_balance;
        logger.info(`Your profit is ${profit.toFixed(4)} ${this.worker.gateService.baseCurrency} (${(this.worker.calculatePercentOf(new_balance, start_balance) - 100).toFixed(3)}%).`);
    }

    validateBalance(active_balance, target_balance) {
        if (active_balance < target_balance) {
            throw new Error('Your account balance is less than target.');
        }
        if ((target_balance * 2) - (target_balance * 0.01) <= active_balance) {
            throw new Error('Your account balance is much more than target.');
        }
        if ((active_balance - target_balance) <= target_balance * 0.005) {
            throw new Error('Your target should include fee rate.(0.005%)');
        }
    }

    async waitForSaleStart(timeout) {
        logger.notice(`Waiting for project start...`);
        return this.worker.getSaleStart(timeout);
    }

    async startBuy(balance, buy_config, canceled = false) {
        let result;

        const deployed_buy_order = await this.worker.deployBuyOrder(balance, buy_config);
        result = {order: deployed_buy_order.order, price: deployed_buy_order.price};

        if (result.order.status !== 'closed') {
            const completed_buy_order = await this.worker.completeBuyOrder(result.order, buy_config);
            result = {order: completed_buy_order.order, price: deployed_buy_order.price};

            if (result.order.status === 'cancelled') {
                // Stop trying after second try, cause time.
                if (canceled === true) {
                    return false;
                }
                return this.startBuy(balance, buy_config, true);
            }

            if (result.order.status === 'modified') {
                // @todo Might be multi-async closure call.
            }
        }

        logger.info('Congrats! Buy order completed.');
        return result;
    }

    async startSell(order, price, sell_config, canceled = false) {
        const deployed_sell_order = await this.worker.deploySellOrder(order, price, sell_config, canceled);

        if (deployed_sell_order.status === 'closed') {
            logger.info('Yeeeeaahhh! Sell completed!!! Have a nice day! P.S. Lorem)');
            return true;
        }

        const completed_sell_order = await this.worker.completeSellOrder(deployed_sell_order, sell_config);

        if (completed_sell_order.status === 'cancelled') {
            return this.startSell(order, price, sell_config, true);
        }

        if (completed_sell_order.status === 'modified') {
            // @todo Might be multi-async closure call.
            logger.info('Congrats! Sell order partially completed.');

            // We are using canceled to sell for current market price.
            return this.startSell(completed_sell_order, price, sell_config, true);
        }

        logger.info('Yeeeeaahhh! Sell completed!!! Have a nice day! P.S. Lorem)');
        return true;
    }

}

module.exports = GateJob;
