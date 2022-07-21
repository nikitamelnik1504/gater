const GateService = require('../Service/GateService.js');
const Worker = require('../Worker/GateWorker.js');
const logger = require('../Logger/Logger.js');

class GateJob {

    gate;
    worker;

    constructor(currency) {
        this.gate = new GateService(currency);
        this.worker = new Worker(currency);
        logger.info(`Starting startup work for ${currency} pair.`);
    }

    async run(balance, buy_depth) {
        const completed_buy_order = await this.startBuy(balance, buy_depth);
        return this.startSell(completed_buy_order);
    }

    async startBuy(balance, buy_depth) {
        const deployed_buy_order = await this.worker.deployBuyOrder(balance, buy_depth);
        const completed_buy_order = await this.worker.completeBuyOrder(deployed_buy_order, 1000);

        if (completed_buy_order.status === 'cancelled') {
            return this.startBuy(balance, buy_depth);
        }

        if (completed_buy_order.status === 'modified') {
            // @todo Might be multi-async closure call.
            return completed_buy_order;
        }

        logger.info('Congrats! Buy order completed.');
        return completed_buy_order;
    }

    async startSell(order) {
        logger.notice('Sell process has been started.');

        const max_sell_price = await this.getMaxSellPrice(order.price, 2, 1000);
        logger.debug(max_sell_price);

        let sell_amount = order.amount - order.fee;
        logger.info(`Calculated possible amount of crypto to sell (including fee) ${sell_amount}.`);

        const globalObject = this;
        let deployed_sell_order;

        await (async function deploySellOrder() {
            logger.notice('Sell order place process has been started. Please wait...');
            deployed_sell_order = await globalObject.gate.createSellOrder(sell_amount, max_sell_price, true).then(result => result, error => {
                logger.warning("Sell order wasn't deployed. Trying again...");
                return false;
            });

            if (deployed_sell_order === false) {
                // @todo Restart price process.
                return deploySellOrder();
            }

            logger.info('Order placed successfully. Waiting for completion...');
            logger.debug(deployed_sell_order);
        })();

        if (deployed_sell_order.status !== 'closed') {
            // @todo Check for current completion percentage.

            const globalObject = this;
            return await (async function completeSell(order = false, first_time = false) {
                let time_spent = 0;

                const getCompletion = async (order_id, time_delay, max_waiting_time) => {
                    return new Promise((resolve) => {
                        logger.notice('Waiting for sell timeout...');
                        const timer = setInterval(async () => {
                            time_spent += time_delay;
                            if (time_spent > max_waiting_time) {
                                clearInterval(timer);
                                resolve(false);
                            }

                            logger.notice('Loading deployed sell order...');
                            const current_sell_order = await globalObject.gate.getOrder(order_id, true);
                            logger.info('Deployed order loaded successfully.');
                            logger.debug(current_sell_order);

                            if (current_sell_order.status === 'closed') {
                                clearInterval(timer);
                                logger.info('Yeeeeaahhh! Sell completed!!! Have a nice day! P.S. Lorem)');
                                logger.debug(current_sell_order);
                                resolve(true);
                            }
                        }, 1000);
                    });
                };

                const resellOrder = async () => {
                    logger.notice('Reselling order process has been started. Please wait...');
                    const canceled_orders = await globalObject.gate.cancelAllOrders(true);
                    logger.info('All exist orders were canceled successfully.');
                    logger.debug(canceled_orders);

                    if (canceled_orders === undefined) {
                        return resellOrder();
                    }

                    const market_orders = await globalObject.gate.getAllMarketOrders(5, true);
                    logger.info('Market orders received successfully.');
                    logger.debug(market_orders);

                    const market_buy_orders = globalObject.gate.getMarketBuyOrders(market_orders);

                    let sell_price = market_buy_orders[2][0];
                    logger.info(`Sell price selected: ${sell_price}.`);

                    logger.notice('Sell order place process has been started. Please wait...');
                    const new_order = await globalObject.gate.createSellOrder(sell_amount, sell_price, true);
                    logger.info('Order placed successfully. Waiting for completion...');
                    logger.debug(new_order);

                    return new_order;
                };

                if (first_time === true) {
                    const is_order_completed = await getCompletion(order.id, 1000, 4000);
                    if (is_order_completed === false) {
                        logger.warning('Order was not completed. Wait for new try...');
                        const new_order = await resellOrder();
                        return completeSell(new_order, false);
                    }
                }

                if (first_time === false) {
                    const is_order_completed = await getCompletion(order.id, 1000, 2000);
                    if (is_order_completed === false) {
                        logger.warning('Order was not completed. Wait for new try...');
                        const new_order = await resellOrder();
                        return completeSell(new_order, false);
                    }
                }
            })(deployed_sell_order, true);
        }
        logger.info('Yeeeeaahhh! Sell completed!!! Have a nice day! P.S. Lorem)');

        return true;
    }

    calculatePercentOf(numA, numB) {
        return Math.floor((numA / numB) * 100);
    }

    async getMaxSellPrice(buy_price, min_price_gain, interval) {
        return new Promise((resolve) => {
            logger.notice('Waiting for best price to sell...');
            const timer = setInterval(async () => {
                const market_orders = await this.gate.getAllMarketOrders(5, true).then(result => result, error => {
                    return false;
                });

                if (market_orders === false) {
                    return;
                }

                logger.info('Market orders received successfully.');
                logger.debug(market_orders);
                const market_buy_orders = this.gate.getMarketBuyOrders(market_orders);

                if (this.calculatePercentOf(market_buy_orders[1][0] - buy_price, buy_price) < min_price_gain) {
                    clearInterval(timer);
                    logger.info(`The best sell price detected: ${market_buy_orders[1][0]}.`);
                    resolve(market_buy_orders[1][0]);
                }
            }, interval);
        });
    }

}

module.exports = GateJob;