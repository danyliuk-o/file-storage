import express from 'express';
import multer from 'multer';
import archiver from 'archiver';
import path from 'path';
import fs from 'fs';
import FileModel from '../models/file.model.js';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = path.join(__dirname, '..');

// Ensure upload and storage directories exist
const uploadDir = path.join(rootDir, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

const storageDir = path.join(rootDir, 'storage');
if (!fs.existsSync(storageDir)) {
    fs.mkdirSync(storageDir);
}

// Multer configuration for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + '-' + file.originalname);
    }
});

// Filter to check file type
const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.txt') {
        cb(null, true);
    } else {
        cb(new Error('Only .txt files are allowed!'), false);
    }
};

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 100 * 1024 // 100KB in bytes
    },
    fileFilter: fileFilter
});

const router = express.Router();

// Helper to zip a single file into destination
const zipFile = (sourcePath, zipDestinationPath, entryName) => {
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(zipDestinationPath);
        const archive = archiver('zip', { zlib: { level: 9 } });

        output.on('close', () => resolve());
        output.on('error', (err) => reject(err));
        archive.on('error', (err) => reject(err));

        archive.pipe(output);
        archive.file(sourcePath, { name: entryName });
        archive.finalize();
    });
};

// Main page route
router.get('/', (req, res) => {
    res.render('index', {
        title: 'File Upload',
        message: null,
        error: null
    });
});

// Files list route
router.get('/files', async (req, res) => {
    try {
        const files = await FileModel.find().sort({ uploadedAt: -1 }).lean();
        res.render('files', {
            title: 'Uploaded Files',
            files
        });
    } catch (err) {
        res.status(500).send('Failed to load files list: ' + err.message);
    }
});

// File upload route
router.post('/upload', upload.single('file'), async (req, res) => {
    if (!req.file) {
        return res.render('index', {
            title: 'File Upload',
            message: null,
            error: 'File was not uploaded'
        });
    }

    const sourcePath = path.join(rootDir, req.file.path);

    try {
        // Prevent duplicate uploads by original filename
        const duplicate = await FileModel.exists({ originalname: req.file.originalname });
        if (duplicate) {
            await fs.promises.unlink(sourcePath);
            return res.render('index', {
                title: 'File Upload',
                message: null,
                error: `File "${req.file.originalname}" was already uploaded`
            });
        }

        const multerFilename = path.basename(req.file.path, path.extname(req.file.path)); // strip original extension
        const storedFilename = `${multerFilename}.zip`;
        const destinationPath = path.join(storageDir, storedFilename);
        const extension = path.extname(req.file.originalname).replace('.', '').toLowerCase();

        await zipFile(sourcePath, destinationPath, req.file.originalname);
        await fs.promises.unlink(sourcePath);

        const archivedStat = await fs.promises.stat(destinationPath);

        await FileModel.create({
            filename: storedFilename,
            originalname: req.file.originalname,
            size: archivedStat.size,
            uploadedAt: new Date(),
            extension: extension
        });

        res.render('index', {
            title: 'File Upload',
            message: `File "${req.file.originalname}" successfully uploaded and archived!`,
            error: null,
            fileInfo: {
                name: req.file.originalname,
                size: (archivedStat.size / 1024).toFixed(2) + ' KB',
                path: destinationPath
            }
        });
    } catch (err) {
        return res.render('index', {
            title: 'File Upload',
            message: null,
            error: 'Failed to process file: ' + err.message
        });
    }
});

// Multer error handling
router.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.render('index', {
                title: 'File Upload',
                message: null,
                error: 'File size exceeds 100KB!'
            });
        }
        return res.render('index', {
            title: 'File Upload',
            message: null,
            error: 'Error uploading file: ' + err.message
        });
    } else if (err) {
        return res.render('index', {
            title: 'File Upload',
            message: null,
            error: err.message
        });
    }
    next();
});

export default router;

