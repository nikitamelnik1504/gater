const GateApi = require('gate-api');
const client = new GateApi.ApiClient();
const api = new GateApi.DeliveryApi(client);
const settle = "usdt";


function runRequest() {
    api.listDeliveryContracts(settle)
        .then(value => console.log('API called successfully. Returned data: ', value.body),
            error => console.error(error));
}


exports.go = runRequest;