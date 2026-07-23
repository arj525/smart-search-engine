const express = require('express');
const path = require('path');
const fs = require('fs');
const { exec, execSync } = require('child_process');
const multer = require('multer');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuration
const DOCS_DIR = path.join(__dirname, '..', 'documents');
const CPP_SRC = path.join(__dirname, 'cpp', 'search_engine.cpp');
const CPP_EXE = path.join(__dirname, 'cpp', 'search_engine.exe');
const PUBLIC_DIR = path.join(__dirname, 'public');

// Middlewares
app.use(express.json());
app.use(express.static(PUBLIC_DIR));

// Create documents directory if it doesn't exist
if (!fs.existsSync(DOCS_DIR)) {
  fs.mkdirSync(DOCS_DIR, { recursive: true });
}

// Compile C++ code if executable is missing or source code has been updated
function compileCppEngine() {
  console.log('Checking C++ search engine status...');
  let needsCompilation = false;

  if (!fs.existsSync(CPP_EXE)) {
    console.log('Search engine executable not found. Compilation needed.');
    needsCompilation = true;
  } else {
    const srcStats = fs.statSync(CPP_SRC);
    const exeStats = fs.statSync(CPP_EXE);
    if (srcStats.mtime > exeStats.mtime) {
      console.log('Search engine source code was updated. Recompilation needed.');
      needsCompilation = true;
    }
  }

  if (needsCompilation) {
    try {
      console.log('Compiling C++ search engine (this may take a few seconds)...');
      const compileCmd = `g++ -O3 -std=c++17 "${CPP_SRC}" -o "${CPP_EXE}"`;
      execSync(compileCmd);
      console.log('C++ search engine compiled successfully!');
    } catch (error) {
      console.error('Failed to compile C++ search engine:', error.message);
      process.exit(1);
    }
  } else {
    console.log('C++ search engine is up to date.');
  }
}

// Perform compilation check
compileCppEngine();

// Multer storage configuration for document uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, DOCS_DIR);
  },
  filename: (req, file, cb) => {
    // Sanitize filename
    const sanitized = file.originalname.replace(/[^a-zA-Z0-9.]/g, '_');
    cb(null, sanitized);
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.txt') {
      return cb(new Error('Only text (.txt) files are allowed'));
    }
    cb(null, true);
  }
});

// --- REST API ENDPOINTS ---

// Search Endpoint: invokes C++ executable
app.post('/api/search', (req, res) => {
  const { query } = req.body;
  if (!query || query.trim() === '') {
    return res.status(400).json({ error: 'Search query cannot be empty.' });
  }

  console.log(`Executing search for query: "${query}"`);

  const escapedQuery = query.replace(/"/g, '\\"');
  const command = `"${CPP_EXE}" --search "${escapedQuery}" --dir "${DOCS_DIR}"`;

  exec(command, { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
    if (error) {
      console.error(`Execution error: ${error}`);
      return res.status(500).json({ error: 'Search engine failed to execute.', details: stderr });
    }

    try {
      const results = JSON.parse(stdout);
      res.json(results);
    } catch (parseError) {
      console.error('Failed to parse C++ stdout as JSON:', parseError);
      console.error('C++ raw stdout:', stdout);
      res.status(500).json({ error: 'Failed to process search engine outputs.', raw: stdout });
    }
  });
});

// Document Comparison Endpoint: invokes C++ executable in compare mode
app.post('/api/compare', (req, res) => {
  const { docA, docB } = req.body;
  if (!docA || !docB) {
    return res.status(400).json({ error: 'Both document names are required.' });
  }

  console.log(`Executing comparison between: "${docA}" and "${docB}"`);

  // Sanitize filenames to prevent shell injections
  const cleanA = docA.replace(/[^a-zA-Z0-9._-]/g, '');
  const cleanB = docB.replace(/[^a-zA-Z0-9._-]/g, '');
  const command = `"${CPP_EXE}" --compare "${cleanA}" "${cleanB}" --dir "${DOCS_DIR}"`;

  exec(command, { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
    if (error) {
      console.error(`Execution error: ${error}`);
      return res.status(500).json({ error: 'Search engine failed to compare documents.', details: stderr });
    }

    try {
      const results = JSON.parse(stdout);
      res.json(results);
    } catch (parseError) {
      console.error('Failed to parse C++ stdout as JSON:', parseError);
      console.error('C++ raw stdout:', stdout);
      res.status(500).json({ error: 'Failed to process document comparison outputs.', raw: stdout });
    }
  });
});

// List Documents Endpoint
app.get('/api/documents', (req, res) => {
  fs.readdir(DOCS_DIR, (err, files) => {
    if (err) {
      return res.status(500).json({ error: 'Could not list documents.' });
    }

    const textFiles = files.filter(f => f.endsWith('.txt'));
    const docData = textFiles.map(filename => {
      const filepath = path.join(DOCS_DIR, filename);
      const stats = fs.statSync(filepath);
      const content = fs.readFileSync(filepath, 'utf-8');
      
      return {
        name: filename,
        size: stats.size,
        updatedAt: stats.mtime,
        preview: content.substring(0, 180) + (content.length > 180 ? '...' : ''),
        content: content
      };
    });

    res.json({ documents: docData });
  });
});

// Upload Document Endpoint
app.post('/api/documents/upload', (req, res) => {
  upload.single('document')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }
    
    console.log(`Uploaded document: ${req.file.filename}`);
    res.json({ 
      success: true, 
      message: `Document '${req.file.filename}' uploaded and indexed successfully.`,
      filename: req.file.filename 
    });
  });
});

// Delete Document Endpoint
app.delete('/api/documents/:name', (req, res) => {
  const filename = req.params.name;
  const filepath = path.join(DOCS_DIR, filename);

  if (path.relative(DOCS_DIR, filepath).startsWith('..')) {
    return res.status(400).json({ error: 'Invalid document name.' });
  }

  if (!fs.existsSync(filepath)) {
    return res.status(404).json({ error: 'Document not found.' });
  }

  fs.unlink(filepath, (err) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to delete document.' });
    }
    console.log(`Deleted document: ${filename}`);
    res.json({ success: true, message: `Document '${filename}' deleted successfully.` });
  });
});

// Start Express Server
app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`Smart Search Engine server running on http://localhost:${PORT}`);
  console.log(`==================================================`);
});
