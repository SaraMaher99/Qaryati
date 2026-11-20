const villageRoutes = require('./modules/villages/village.routes');
const authRoutes = require('./modules/auth/auth.routes');

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');


const app = express();
const PORT = process.env.PORT || 8000;

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

app.get('/', (req, res) => res.json({ message: "Qaryati شغال Node!" }));
app.get('/health', (req, res) => res.json({ status: "ok", version: "v1" }));

// هون الصفحة الاولى كلها
app.use('/api/v1/villages', villageRoutes);
app.use('/api/v1/auth', authRoutes);

app.use((req, res) => res.status(404).json({ success: false, message: "Route not found" }));

app.use((err, req, res, next) => {
  console.error(err);
 res.status(err.statusCode || err.status || 500).json({
  success: false,
  message: err.message || "Internal Server Error"
});
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));