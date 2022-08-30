const ExchangeBase = require('../Base/ExchangeBase.js');
const GateApi = require('gate-api');
const config = require('../../credentials.json');
const {Order} = require("gate-api");
const logger = require('../Logger/Logger.js');

class GateService extends ExchangeBase {

    initializeClient(config) {
        const client = new GateApi.ApiClient();
        client.setApiKeySecret(config.gate.apiKey, config.gate.secretKey);
        return client;
    }

    constructor(new_currency, base_currency) {
        super();
        this.newCurrency = new_currency;
        this.baseCurrency = base_currency;
        let client = this.initializeClient(config);
        this.spotApi = new GateApi.SpotApi(client);
    }

    async getAllMarketOrders(limit, force = {force: false, count: 0}) {
        const request = async () => {
            return this.spotApi.listOrderBook(`${this.newCurrency}_${this.baseCurrency}`, {
                'interval': '0', 'limit': limit + 1
            }).then(result => {
                logger.debug('Market orders received successfully.');
                logger.debug(result);
                return result;
            }, error => {
                return this.catchError(error, 'Market orders not received.');
            });
        };

        return this.makeRequest(request, force.force, force.count);
    }

    async getOriginalBalance() {
        const request = async () => {
            return this.spotApi.listSpotAccounts({
                currency: this.baseCurrency
            }).then(result => {
                logger.debug('Original balance received successfully.');
                logger.debug(result);
                return result;
            }, error => {
                return this.catchError(error, 'Original balance not received.');
            });
        }

        return this.makeRequest(request);
    }

    async getTokenBalance() {
        const request = async () => {
            return this.spotApi.listSpotAccounts({
                currency: this.newCurrency
            }).then(result => {
                logger.debug('Token balance received successfully.');
                logger.debug(result);
                return result;
            }, error => {
                return this.catchError(error, 'Token balance not received.');
            });
        }

        return this.makeRequest(request);
    }

    getMarketSellOrders(all_orders) {
        return all_orders.asks;
    }

    getMarketBuyOrders(all_orders) {
        return all_orders.bids;
    }

    async createOrder(side, amount, price, force = {force: false, count: 0}) {
        const order = new Order();
        order.currencyPair = `${this.newCurrency}_${this.baseCurrency}`;
        order.side = side;
        order.amount = amount;
        order.price = price;
        logger.debug('Order object built successfully.');
        logger.debug(order);

        const request = async () => {
            return this.spotApi.createOrder(order).then(result => {
                logger.debug(`Order of ${side} side placed successfully.`);
                logger.debug(result);
                return result;
            }, error => {
                return this.catchError(error, `Order has not placed.`);
            });
        };

        return this.makeRequest(request, force.force, force.count);
    }

    async createSellOrder(amount, price, force = {force: false, count: 0}) {
        return this.createOrder('sell', amount, price, force);
    }

    async createBuyOrder(amount, price, force = {force: false, count: 0}) {
        return this.createOrder('buy', amount, price, force);
    }

    getAvailableAmountToBuy(balance, price) {
        return (balance / price).toFixed(14);
    }

    async getOrder(id, force = {force: false, count: 0}) {
        const request = async () => {
            return this.spotApi.getOrder(id, `${this.newCurrency}_${this.baseCurrency}`, {account: 'spot'}).then(result => {
                logger.debug(`Order ${id} received successfully.`);
                logger.debug(result);
                return result;
            }, error => {
                return this.catchError(error, `Order ${id} not received.`);
            });
        };

        return this.makeRequest(request, force.force, force.count);
    }

    async cancelAllOrders(force = false) {
        const request = async () => {
            return this.spotApi.cancelOrders(`${this.newCurrency}_${this.baseCurrency}`, {account: 'spot'})
                .then(result => {
                    logger.debug('All orders were canceled successfully.');
                    logger.debug(result);
                    return result;
                }, error => {
                    return this.catchError(error, "All orders weren't canceled.");
                });
        };

        return this.makeRequest(request, force);
    }

    async cancelOrder(id, force = {force: false, count: 0}) {
        const request = async () => {
            return this.spotApi.cancelOrder(id, `${this.newCurrency}_${this.baseCurrency}`, {account: 'spot'})
                .then(result => {
                    logger.debug(`Order ${id} was canceled successfully.`);
                    logger.debug(result);
                    return result;
                }, error => {
                    throw this.catchError(error, `Order ${id} wasn't canceled.`);
                });
        };

        return this.makeRequest(request, force.force, force.count);
    }

    async makeRequest(request, force = false, count = 10) {
        if (force === true) {
            return this.makeAsyncRequest(request, count).then(result => {
                logger.debug('Async requests completed.');
                logger.debug(result);
                return result.body;
            });
        }

        return request().then(result => {
            logger.debug('Single request completed.');
            logger.debug(result);
            return result.body;
        });
    }

    async makeAsyncRequest(request, count) {
        let requests = [];

        for (let i = 0; i < count; i++) {
            requests.push(request());
        }

        return new Promise(async (resolve, reject) => {
            let last_error;
            await Promise.all(requests.map(async (item) => {
                await item.then(result => {
                    logger.debug(result);
                    if (result.response === undefined) {
                        return;
                    }

                    if (result.response.status === 200 || result.response.status === 201) {
                        resolve(result);
                    }
                }, error => {
                    last_error = error;
                });
            }));

            reject(last_error);
        });
    }

    catchError(error, message) {
        logger.debug(message);
        if (error.response !== undefined) {
            logger.debug(error.response);
        } else {
            logger.debug(error);
        }

        return error;
    }
}

module.exports = GateService;
