const orders_list_first_result = require('./orders_1.json');

class SpotApiTest {
    buyOrder;
    sellOrder;

    listOrderBook(currencyPair, {interval, limit}) {
        return new Promise(function (resolve, reject) {
            resolve({body: orders_list_first_result});
        });
    }

    createOrder(order) {
        order.id = 1000000;
        order.status = 'open';

        this.buyOrder = order;
        return new Promise(function (resolve, reject) {
            resolve({body: order})
        });
    }

    getOrder(id, currencyPair, {account}) {
        this.buyOrder.fee = '0';
        this.buyOrder.status = 'closed';

        let order = this.buyOrder;
        return new Promise(function (resolve, reject) {
            resolve({body: order});
        })
    }
}

module.exports = SpotApiTest;