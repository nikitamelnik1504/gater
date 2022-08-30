class ExchangeBase {

    spotApi;
    newCurrency;
    baseCurrency;

    getAllMarketOrders() {
        return [];
    }

    getMarketSellOrders(all_orders) {
        return all_orders['sell'];
    }

    getMarketBuyOrders(all_orders) {
        return all_orders['buy'];
    }

    createOrder(side, amount, price) {
        this.spotApi.createOrder(side, `${this.newCurrency}_${this.baseCurrency}`, amount, price);
    }

    createSellOrder(amount, price) {
        return this.createOrder('sell', amount, price);
    }

    createBuyOrder(amount, price) {
        return this.createOrder('buy', amount, price);
    }

    getOrder(id) {
        return this.spotApi.getOrder(id);
    }
}

module.exports = ExchangeBase;