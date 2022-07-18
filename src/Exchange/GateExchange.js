const ExchangeBase = require('../Base/ExchangeBase.js');
const GateApi = require('gate-api');
const config = require('../../config.json');
const {Order} = require("gate-api");
const logger = require('../Logger/Logger.js');

class GateExchange extends ExchangeBase {

    initializeClient(config) {
        const client = new GateApi.ApiClient();
        client.setApiKeySecret(config.apiKey, config.secretKey);
        return client;
    }

    constructor(currency_pair) {
        super();
        this.currencyPair = currency_pair;
        let client = this.initializeClient(config);
        this.spotApi = new GateApi.SpotApi(client);
    }

    getCurrentTime() {
        let current_date = new Date();
        return current_date.toLocaleTimeString();
    }

    async getAllMarketOrders(limit, force = false) {
        const request = () => {
            return this.spotApi.listOrderBook(this.currencyPair, {
                'interval': '0', 'limit': limit + 1
            }).then(result => {
                logger.debug('Market orders received successfully.');
                logger.debug(result);

                return result;
            }, error => {
                logger.debug('Market orders not received.');
                logger.debug(error);

                return error;
            });
        };

        if (force === true) {
            const result = await this.makeAsyncRequest(request);
            logger.debug('Async requests completed.');
            logger.debug(result);
            return result;
        } else {
            const result = await request();
            logger.debug('Single request completed.');
            return result.then(result => result.body);
        }
    }

    getMarketSellOrders(all_orders) {
        return all_orders.asks;
    }

    getMarketBuyOrders(all_orders) {
        return all_orders.bids;
    }

    async createOrder(side, amount, price, force = false) {
        const order = new Order();
        order.currencyPair = this.currencyPair;
        order.side = side;
        order.amount = amount;
        order.price = price;

        const request = () => {
            return this.spotApi.createOrder(order).then(result => {
                logger.debug(`Order of ${side} side placed successfully.`);
                logger.debug(result);
                return result;
            }, error => {
                logger.debug(`Order has not placed.`);
                logger.debug(error);
                return error;
            });
        };

        if (force === true) {
            const result = await this.makeAsyncRequest(request);
            logger.debug('Async requests completed.');
            logger.debug(result);
            return result;
        } else {
            const result = await request();
            logger.debug('Single request completed.');
            logger.debug(result);
            return result.then(result => result.body);
        }
    }

    async createSellOrder(amount, price, force = false) {
        return this.createOrder('sell', amount, price, force);
    }

    createBuyOrder(amount, price, force = false) {
        return this.createOrder('buy', amount, price, force);
    }

    getAvailableAmountToBuy(balance, price) {
        return (balance / price).toFixed(5);
    }

    getOrder(id, force = false) {
        const request = () => {
            return this.spotApi.getOrder(id, this.currencyPair, {account: 'spot'}).then(value => {
                this.logOrder('get', value.body);
                return value;
            }, error => {
                console.log(error.response.data);
                return error;
            });
        };

        if (force === true) {
            return this.makeAsyncRequest(request);
        } else {
            return request().then(result => result.body);
        }
    }

    cancelAllOrders(force = false) {
        const request = () => {
            return this.spotApi.cancelOrders(this.currencyPair, {account: 'spot', side: 'sell'})
                .then(value => {
                    return value;
                }, error => {
                    console.log(error.response.data)
                    return error;
                });
        };

        if (force === true) {
            return this.makeAsyncRequest(request);
        } else {
            return request().then(result => result.body);
        }
    }

    logOrder(type, order) {
        if (type === 'create') {
            console.log(`${this.getCurrentTime()} ` + `Created Order: ${order.id};
            Price: ${order.price}
            Amount: ${order.amount}
            Current Status: ${order.status}
           `);
        }
        if (type === 'get') {
            console.log(`${this.getCurrentTime()} ` + `Received Order: ${order.id};
        Price: ${order.price}
        Amount: ${order.amount}
        Fee: ${order.fee}
        Current Status: ${order.status}
        `);
        }
    }

    async makeAsyncRequest(request) {
        let requests = [];

        for (let i = 0; i < 10; i++) {
            requests.push(request());
        }

        return new Promise((resolve) => {
            Promise.all(requests.map(async (item) => {
                const result = await item;

                if (result.response.status === 200 || result.response.status === 201) {
                    resolve(result.body);
                }
            }));
        });
    }
}

function decimalCount(num) {
    // Convert to String
    const numStr = String(num);
    // String Contains Decimal
    if (numStr.includes('.')) {
        return numStr.split('.')[1].length;
    }
    // String Does Not Contain Decimal
    return 0;
}

module.exports = GateExchange;
