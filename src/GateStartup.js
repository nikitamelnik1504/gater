const StartupExchange = require('./StartupExchange.js');
const GateApi = require('gate-api');
const config = require('../config.json');
const {Order} = require("gate-api");

class GateStartup extends StartupExchange {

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

    getAllMarketOrders() {
        this.spotApi.listOrderBook(this.currencyPair, {
            'interval': '0', 'limit': 5
        }).then(orders => {
            console.log('Market orders received successfully.');
            return orders;
        }, error => {
            console.log(error.response.data);
        });
    }



    logOrder(type, order) {
        if (type === 'create') {
            console.log(`Created Order: ${order.id};
            Price: ${order.price}
            Amount: ${order.amount}
            Current Status: ${order.status}
           `);
        }
        if (type === 'get') {
            console.log(`Completed Order: ${order.id};
        Price: ${order.price}
        Amount: ${order.amount}
        Fee: ${order.fee}
        Current Status: ${order.status}
        `);
        }
    }

}

function runRequest(currency_pair, balance, amount_digits_after_comma) {
    const client = new GateApi.ApiClient();
    client.setApiKeySecret(config.apiKey, config.secretKey);
    const spot_api = new GateApi.SpotApi(client);
    const opts = {
        'interval': '0', 'limit': 5,
    };

    spot_api.listOrderBook(currency_pair, opts).then(orders => {
        let lowest_price = getTheLowestSellOrder(orders.body.asks);

        const amount = (balance / lowest_price).toFixed(amount_digits_after_comma);

        createOrder(spot_api, currency_pair, 'buy', amount, lowest_price).then(buy_order => {
            if (buy_order !== undefined) {
                logOrder('create', buy_order);

                const getCompletedOrder = () => {
                    getOrder(spot_api, buy_order.id, currency_pair).then(completed_order => {
                        logOrder('get', completed_order);
                        if (completed_order.status !== 'closed') {
                            getCompletedOrder();
                        } else {
                            let order_amount = completed_order.amount - completed_order.fee;
                            let highest_price = completed_order.price * 1.003;
                            createOrder(spot_api, currency_pair, 'sell', order_amount, highest_price).then(sell_order => {
                                logOrder('create', sell_order);
                            });
                        }
                    });
                }
                getCompletedOrder();
            }
        });
    });
}

function getOrder(api, order_id, currency_pair) {
    return api.getOrder(order_id, currency_pair, {account: 'spot'}).then(value => value.body, error => {
        console.log(error.response.data);
    });
}

function createOrder(api, currency_pair, side, amount, price) {
    const order = new Order();
    order.currencyPair = currency_pair;
    order.side = side;
    order.amount = amount;
    order.price = price;
    return api.createOrder(order).then(value => value.body, error => {
        console.log(error.response.data);
    });
}

function getTheLowestSellOrder(sell_orders) {
    return sell_orders[0][0];
}

function getBestSellOrder(sell_orders) {
    return sell_orders[1][0];
}

function getBestBuyOrder(buy_orders) {
    return buy_orders[1][0];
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

module.exports = GateStartup;
