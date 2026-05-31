// DOM Elements
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const fileSelectedCard = document.getElementById('file-selected-card');
const selectedFilename = document.getElementById('selected-filename');
const selectedFilesize = document.getElementById('selected-filesize');
const cancelUploadBtn = document.getElementById('cancel-upload-btn');
const startTranscribeBtn = document.getElementById('start-transcribe-btn');

const processingCard = document.getElementById('processing-card');
const processingStatusTitle = document.getElementById('processing-status-title');
const processingStatusDesc = document.getElementById('processing-status-desc');
const progressBar = document.getElementById('progress-bar');

const resultsCard = document.getElementById('results-card');
const resultFilename = document.getElementById('result-filename');
const confidenceBadge = document.getElementById('confidence-badge');
const confidenceValue = document.getElementById('confidence-value');
const transcriptTextarea = document.getElementById('transcript-textarea');
const uploadAnotherBtn = document.getElementById('upload-another-btn');
const copyBtn = document.getElementById('copy-btn');
const downloadBtn = document.getElementById('download-btn');

const errorBanner = document.getElementById('error-banner');
const errorMessage = document.getElementById('error-message');
const closeError = document.getElementById('close-error');

const toast = document.getElementById('toast');

// State Variables
let selectedFile = null;
let progressInterval = null;

// Allowed Configurations
const ALLOWED_EXTENSIONS = ['wav', 'mp3', 'flac'];
const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB

// Helper: Format File Size
function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const dm = 2;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

// Helper: Show Error Banner
function showError(message) {
    errorMessage.textContent = message;
    errorBanner.classList.remove('hidden');
    errorBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Helper: Hide Error Banner
function hideError() {
    errorBanner.classList.add('hidden');
}

// Close Error Event
closeError.addEventListener('click', hideError);

// Drag & Drop Handlers
['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    }, false);
});

['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
    }, false);
});

dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
        handleFileSelection(files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFileSelection(e.target.files[0]);
    }
});

// Click on DropZone triggers File Input
dropZone.addEventListener('click', () => {
    fileInput.click();
});

// Process File Selection
function handleFileSelection(file) {
    hideError();
    
    // Check file extension
    const ext = file.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
        showError(`Unsupported file format. Please upload a WAV, MP3, or FLAC file.`);
        return;
    }
    
    // Check file size
    if (file.size > MAX_FILE_SIZE) {
        showError(`File size exceeds the 15 MB limit. Please select a smaller file.`);
        return;
    }
    
    selectedFile = file;
    selectedFilename.textContent = file.name;
    selectedFilesize.textContent = formatBytes(file.size);
    
    // UI Transition
    dropZone.classList.add('hidden');
    fileSelectedCard.classList.remove('hidden');
}

// Cancel / Clear File
cancelUploadBtn.addEventListener('click', resetApp);
uploadAnotherBtn.addEventListener('click', resetApp);

function resetApp() {
    selectedFile = null;
    fileInput.value = '';
    
    // Reset layout
    fileSelectedCard.classList.add('hidden');
    processingCard.classList.add('hidden');
    resultsCard.classList.add('hidden');
    confidenceBadge.classList.add('hidden');
    dropZone.classList.remove('hidden');
    
    // Stop any progress animation
    if (progressInterval) {
        clearInterval(progressInterval);
    }
}

// Start Transcription
startTranscribeBtn.addEventListener('click', () => {
    if (!selectedFile) return;
    
    hideError();
    fileSelectedCard.classList.add('hidden');
    processingCard.classList.remove('hidden');
    
    // Start Progress Bar Animation
    startProgressBarAnimation();
    
    // Create Form Data
    const formData = new FormData();
    formData.append('file', selectedFile);
    
    // Send API Request
    fetch('/api/transcribe', {
        method: 'POST',
        body: formData
    })
    .then(async response => {
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'Transcription failed');
        }
        return data;
    })
    .then(data => {
        // Complete progress bar
        clearInterval(progressInterval);
        progressBar.style.width = '100%';
        
        setTimeout(() => {
            showResults(data);
        }, 500);
    })
    .catch(error => {
        clearInterval(progressInterval);
        processingCard.classList.add('hidden');
        fileSelectedCard.classList.remove('hidden');
        showError(error.message || 'An unexpected error occurred. Please try again.');
    });
});

// Dynamic Loader Progress Simulation
function startProgressBarAnimation() {
    let progress = 0;
    progressBar.style.width = '0%';
    
    const steps = [
        { limit: 15, title: 'Uploading Audio', desc: 'Uploading audio file to server...' },
        { limit: 45, title: 'Analyzing Format', desc: 'Decoding audio tracks and converting sample rate...' },
        { limit: 75, title: 'Noise Filtering', desc: 'Adjusting background levels for optimal accuracy...' },
        { limit: 92, title: 'Speech Engine', desc: 'Running speech-to-text recognition algorithms...' }
    ];
    
    let currentStepIdx = 0;
    
    if (progressInterval) clearInterval(progressInterval);
    
    progressInterval = setInterval(() => {
        progress += Math.random() * 2 + 0.5;
        
        if (progress > 95) {
            progress = 95; // Wait at 95% until fetch finishes
        }
        
        progressBar.style.width = `${progress}%`;
        
        // Find corresponding step text
        const step = steps.find(s => progress <= s.limit) || steps[steps.length - 1];
        processingStatusTitle.textContent = step.title;
        processingStatusDesc.textContent = step.desc;
        
    }, 200);
}

// Display Transcription Results
function showResults(data) {
    processingCard.classList.add('hidden');
    resultsCard.classList.remove('hidden');
    
    resultFilename.textContent = data.filename;
    transcriptTextarea.value = data.transcript;
    
    // Display Confidence Badge if available
    if (data.confidence !== null && data.confidence !== undefined) {
        confidenceValue.textContent = `${data.confidence}% Confidence`;
        confidenceBadge.classList.remove('hidden');
    } else {
        confidenceBadge.classList.add('hidden');
    }
}

// Copy to Clipboard
copyBtn.addEventListener('click', () => {
    const text = transcriptTextarea.value;
    if (!text) return;
    
    navigator.clipboard.writeText(text).then(() => {
        showToast();
    }).catch(err => {
        console.error('Could not copy text: ', err);
    });
});

function showToast() {
    toast.classList.remove('hidden');
    // Force browser reflow to trigger animation
    void toast.offsetWidth;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 400);
    }, 2000);
}

// Download Transcript as TXT
downloadBtn.addEventListener('click', () => {
    const text = transcriptTextarea.value;
    if (!text) return;
    
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    
    // Get filename without original extension and append _transcript.txt
    const baseName = selectedFile ? selectedFile.name.rsplit('.', 1)[0] : 'transcript';
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}_transcript.txt`;
    document.body.appendChild(a);
    a.click();
    
    // Cleanup
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, 0);
});

// Helper for Javascript rsplit/split equivalent on string
String.prototype.rsplit = function(sep, maxsplit) {
    const split = this.split(sep);
    return maxsplit ? [ split.slice(0, -maxsplit).join(sep), split.slice(-maxsplit).join(sep) ] : split;
};
