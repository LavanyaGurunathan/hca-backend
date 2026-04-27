const express = require('express');
const severityRoutes = require('./routes/severityRoutes');
const cors = require('cors');

const app = express();

const corsOptions = {
    origin: 'http://localhost:4200',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: true
};

app.use(cors(corsOptions));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.get('', (req, res) => {
    res.send('Health Care Analysis Working');
});
app.use('/api/patient', severityRoutes);

module.exports = app;