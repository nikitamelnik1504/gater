const GateExchange = require('../Exchange/GateExchange.js');
const logger = require('../Logger/Logger.js');

class GateStartup {

    gate;

    constructor(currency) {
        this.gate = new GateExchange(currency);
        logger.info(`Starting startup work for ${currency} pair.`);
    }

    async run(balance, buy_depth) {
        const completed_buy_order = await this.startBuy(balance, buy_depth);
        return this.startSell(completed_buy_order);
    }

    async startBuy(balance, buy_depth) {
        logger.notice('Buy process has been started.');
        const start_market_orders = await this.gate.getAllMarketOrders(buy_depth, true).then(result => result, error => {
            logger.warning("Orders weren't loaded. Restarting...");
            return false;
        });

        if (start_market_orders === false) {
            return this.startBuy(balance, buy_depth);
        }

        logger.info('Loaded market orders.');
        logger.debug(start_market_orders);

        const start_market_buy_orders = this.gate.getMarketBuyOrders(start_market_orders);

        if (start_market_buy_orders.length === 0) {
            logger.notice(`Startup didn't start yet!`);
            return this.startBuy(balance, buy_depth);
        }

        let buy_orders = this.gate.getMarketSellOrders(start_market_orders);
        let buy_price = parseFloat(buy_orders[buy_depth][0]);
        logger.info(`Buy price selected ${buy_price}.`);

        let buy_amount = this.gate.getAvailableAmountToBuy(balance, buy_price);
        logger.info(`Calculated amount to buy: ${buy_amount}.`);

        logger.notice('Buy order place process has been started. Please wait...');

        let deployed_buy_order = await this.gate.createBuyOrder(buy_amount, buy_price, true).then(result => result, error => {
            logger.warning("Buy order wasn't deployed. Restarting...");
            return false;
        });

        if (deployed_buy_order === false) {
            return this.startBuy(balance, buy_depth);
        }

        logger.info('Order placed successfully. Waiting for completion...');
        logger.debug(deployed_buy_order);

        logger.notice('Loading deployed buy order...');

        deployed_buy_order = await this.completeBuy(deployed_buy_order, 1000);

        if (deployed_buy_order.status === 'cancelled') {
            logger.debug(deployed_buy_order);

            // Check if order was filled partially.
            if (deployed_buy_order.amount !== deployed_buy_order.left) {
                const already_filled = deployed_buy_order.amount - deployed_buy_order.left;
                const completed_balance = already_filled * deployed_buy_order.price;
                if (completed_balance > 1) {
                    deployed_buy_order.amount = already_filled;
                    return deployed_buy_order;
                }
            }

            return this.startBuy(balance, buy_depth);
        }

        logger.info('Congrats! Buy order completed.');
        return deployed_buy_order;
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

    async completeBuy(order, timeout) {
        const result = await new Promise((resolve) => {
            setTimeout(async () => {
                await this.gate.getOrder(order.id, true).then(result => {
                    resolve(result);
                }, error => {
                    logger.warning("Deployed order wasn't loaded. Trying again...");
                    resolve(false);
                });
            }, timeout);
        });

        if (result === false) {
            return this.completeBuy(order, timeout);
        }

        logger.info('Deployed order loaded successfully.');
        logger.debug(result);

        if (result.status !== 'closed') {
            // @todo !!!IMPORTANT. Check for percent of completed order.

            logger.warning('Not completed order - trying again...');
            // @todo Implement cancellation timeout of order.
            return this.gate.cancelOrder(result.id, true);
        }

        return result;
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

module.exports = GateStartup;