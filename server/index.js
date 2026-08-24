// server/index.js
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authMiddleware = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const complaintRoutes = require('./routes/complaint');
const adminRoutes = require('./routes/admin');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());

// Public routes
app.use('/api/auth', authRoutes);
app.use('/api/complaint', complaintRoutes);

// Protected admin routes
app.use('/api/admin', authMiddleware.verifyAdmin, adminRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
