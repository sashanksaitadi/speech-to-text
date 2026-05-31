import os
import uuid
from flask import Flask, request, jsonify, send_from_directory
import speech_recognition as sr
from pydub import AudioSegment
from werkzeug.utils import secure_filename

app = Flask(__name__, static_folder='static', static_url_path='')

# Configuration
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'uploads')
ALLOWED_EXTENSIONS = {'wav', 'mp3', 'flac'}
MAX_CONTENT_LENGTH = 15 * 1024 * 1024  # 15 MB limit

app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
app.config['MAX_CONTENT_LENGTH'] = MAX_CONTENT_LENGTH

# Ensure upload directory exists
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/api/transcribe', methods=['POST'])
def transcribe_audio():
    # 1. Validation
    if 'file' not in request.files:
        return jsonify({'error': 'No file part in the request'}), 400
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected for uploading'}), 400
    
    if not allowed_file(file.filename):
        return jsonify({'error': f'Unsupported file format. Supported formats are: {", ".join(ALLOWED_EXTENSIONS).upper()}'}), 400
    
    # Secure filename and create unique path
    ext = file.filename.rsplit('.', 1)[1].lower()
    unique_id = str(uuid.uuid4())
    secure_name = f"{unique_id}_{secure_filename(file.filename)}"
    input_path = os.path.join(app.config['UPLOAD_FOLDER'], secure_name)
    temp_wav_path = os.path.join(app.config['UPLOAD_FOLDER'], f"{unique_id}_temp.wav")
    
    try:
        # Save uploaded file
        file.save(input_path)
        
        # 2. Conversion using pydub
        try:
            # Load audio file (supports WAV, MP3, FLAC with FFmpeg installed)
            audio = AudioSegment.from_file(input_path)
            
            # Normalize audio: convert to mono, 16kHz, 16-bit for optimal speech recognition
            audio = audio.set_frame_rate(16000).set_channels(1)
            audio.export(temp_wav_path, format="wav")
        except Exception as e:
            return jsonify({'error': f'Failed to process audio format: {str(e)}. Please check if the file is corrupted.'}), 400
        
        # 3. Speech Recognition
        recognizer = sr.Recognizer()
        
        try:
            with sr.AudioFile(temp_wav_path) as source:
                # Adjust for ambient noise to improve accuracy
                recognizer.adjust_for_ambient_noise(source, duration=0.5)
                audio_data = recognizer.record(source)
        except Exception as e:
            return jsonify({'error': f'Failed reading audio data: {str(e)}'}), 400
        
        try:
            # Call Google Speech API with show_all=True to get confidence metrics
            api_response = recognizer.recognize_google(audio_data, show_all=True)
            
            if not api_response or 'alternative' not in api_response or len(api_response['alternative']) == 0:
                return jsonify({'error': 'No speech could be recognized. Please check the audio quality or content.'}), 422
            
            # Extract the best transcript and confidence
            best_alternative = api_response['alternative'][0]
            transcript = best_alternative.get('transcript', '')
            confidence = best_alternative.get('confidence', None)
            
            # Format confidence percentage
            confidence_pct = round(confidence * 100, 1) if confidence is not None else None
            
            return jsonify({
                'success': True,
                'transcript': transcript,
                'confidence': confidence_pct,
                'filename': file.filename
            })
            
        except sr.UnknownValueError:
            return jsonify({'error': 'No speech could be recognized. Please check the audio quality or content.'}), 422
        except sr.RequestError as e:
            return jsonify({'error': f'Google Speech Recognition service request failed: {str(e)}. Please check your internet connection.'}), 503
            
    except Exception as e:
        return jsonify({'error': f'An unexpected error occurred during transcription: {str(e)}'}), 500
        
    finally:
        # 4. Strict Cleanup of Uploaded and Converted Files
        for path in (input_path, temp_wav_path):
            if path and os.path.exists(path):
                try:
                    os.remove(path)
                except Exception as e:
                    app.logger.error(f"Error removing temporary file {path}: {str(e)}")

if __name__ == '__main__':
    # Run server locally on port 5000
    app.run(host='127.0.0.1', port=5000, debug=True)
