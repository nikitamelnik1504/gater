const ExchangeBase = require('../Base/ExchangeBase.js');
const GateApi = require('gate-api');
const config = require('../../config.json');
const {Order} = require("gate-api");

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
        if (force === true) {
            let requests = [];

            for (let i = 0; i < 10; i++) {
                requests.push(this.spotApi.listOrderBook(this.currencyPair, {
                    'interval': '0', 'limit': limit + 1
                }));
            }

            return new Promise((resolve) => {
                Promise.all(requests.map(async (item) => {
                    const result = await item;
                    if (result.response.status === 200) {
                        resolve(result.body);
                    }
                }));
            });
        } else {
            return this.spotApi.listOrderBook(this.currencyPair, {
                'interval': '0', 'limit': limit + 1
            }).then(orders => {
                console.log(`${this.getCurrentTime()} ` + 'Market orders received successfully.');
                return orders.body;
            }, error => {
                console.log(error.response.data);
            });
        }
    }

    getMarketSellOrders(all_orders) {
        return all_orders.asks;
    }

    getMarketBuyOrders(all_orders) {
        return all_orders.bids;
    }

    createOrder(side, amount, price) {
        const order = new Order();
        order.currencyPair = this.currencyPair;
        order.side = side;
        order.amount = amount;
        order.price = price;
        return this.spotApi.createOrder(order).then(value => {
            console.log(`${this.getCurrentTime()} ` + `Order of ${side} side placed successfully.`);
            this.logOrder('create', value.body);
            return value.body;
        }, error => {
            console.log(error.response.data);
        });
    }

    createSellOrder(amount, price) {
        return this.createOrder('sell', amount, price);
    }

    createBuyOrder(amount, price) {
        return this.createOrder('buy', amount, price);
    }

    getAvailableAmountToBuy(balance, price, amount_digits_after_comma) {
        return (balance / price).toFixed(amount_digits_after_comma);
    }

    getOrder(id) {
        return this.spotApi.getOrder(id, this.currencyPair, {account: 'spot'}).then(value => {
            this.logOrder('get', value.body);
            return value.body;
        }, error => {
            console.log(error.response.data);
        });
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

    cancelAllOrders() {
        return this.spotApi.cancelOrders(this.currencyPair, {account: 'spot', side: 'sell'})
            .then(value => {
                return value.body;
            }, error => {
                console.log(error.response.data)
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
