"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const app_1 = require("./app");
const port = Number(process.env.PORT) || 5000;
const app = (0, app_1.createApp)();
app.listen(port, () => {
    console.log(`API ChurchBassam sur le port ${port}`);
});
