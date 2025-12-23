import mongoose from 'mongoose';

const fileSchema = new mongoose.Schema({
    filename: { type: String, required: true },
    originalname: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedAt: { type: Date, required: true, default: Date.now },
    extension: { type: String, required: true }
});

const FileModel = mongoose.model('File', fileSchema, 'files');

export default FileModel;

