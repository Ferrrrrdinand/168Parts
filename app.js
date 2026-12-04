const app = require('./backend/src/server');
const config = require('./backend/src/config/config');
const dbManager = require('./backend/src/config/database');
const userModel = require('./backend/src/models/userModel');

const PORT = process.env.PORT || config.port || 3000;

app.listen(PORT, async () => {
  console.log(`168 Parts server listening on port ${PORT}`);
  await dbManager.init();
  await userModel.ensureDefaultUsers();
});
