import "dotenv/config";
import { createApp } from "./app";
import { assertAuthConfigSafe } from "./utils/authTokens";

assertAuthConfigSafe();

const port = Number(process.env.PORT) || 5000;
const app = createApp();
app.listen(port, () => {
  console.log(`API ChurchBassam sur le port ${port}`);
});
