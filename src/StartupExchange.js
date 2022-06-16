class StartupExchange {

    spotApi;
    currencyPair;

    constructor(spot_api) {
        this.spotApi = spot_api;
    }

    getAllMarketOrders = () => {
        return this.spotApi.getOrders();
    }

    getMarketSellOrders = () => {
        let orders = this.getAllMarketOrders();
        return orders['sell'];
    }

    getMarketBuyOrders = () => {
        let orders = this.getAllMarketOrders();
        return orders['buy'];
    }

    getTheCheapestMarketSellOrder = () => {
        let orders = this.getMarketSellOrders();
        return orders[0];
    }

    getTheMostExpensiveMarketBuyOrder = () => {
        let orders = this.getMarketBuyOrders();
        return orders[0];
    }

    createSellOrder = (amount, price) => {
        this.spotApi.createOrder('sell', this.currencyPair, amount, price);
    }

    createBuyOrder = (amount, price) => {
        this.spotApi.createOrder('buy', this.currencyPair, amount, price);
    }

    getOrder = (id) => {
        return this.spotApi.getOrder(id);
    }
}