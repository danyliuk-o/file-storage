import express from 'express';
import path from 'path';
import mongoose from 'mongoose';
import fileRouter from './routers/fileRoutes.js';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 4300;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/site';

// Mongo connection
mongoose.connect(MONGODB_URI)
    .then(() => console.log('Connected to MongoDB'))
    .catch((err) => {
        console.error('MongoDB connection error:', err);
        process.exit(1);
    });

// Pug configuration
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));

// Middleware for static files
app.use(express.static('public'));
app.use('/storage', express.static(path.join(__dirname, 'storage')));

// Routes
app.use('/', fileRouter);

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
