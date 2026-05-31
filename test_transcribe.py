import os
import requests
import speech_recognition as sr
from pydub import AudioSegment

def download_sample_audio(url, save_path):
    print(f"Downloading sample audio from {url}...")
    response = requests.get(url, timeout=15)
    response.raise_for_status()
    with open(save_path, 'wb') as f:
        f.write(response.content)
    print(f"Saved sample audio to {save_path}")

def run_test():
    sample_url = "https://github.com/realpython/python-speech-recognition/raw/master/audio_files/harvard.wav"
    os.makedirs("test_data", exist_ok=True)
    input_path = os.path.join("test_data", "harvard.mp3")
    temp_wav_path = os.path.join("test_data", "harvard_temp.wav")
    
    # 1. Download sample file if it doesn't exist
    if not os.path.exists(input_path):
        try:
            download_sample_audio(sample_url, input_path)
        except Exception as e:
            print(f"Error downloading sample audio: {e}")
            return
    
    # 2. Process format with pydub (WAV -> Mono 16kHz WAV)
    print("Processing audio format using pydub...")
    try:
        audio = AudioSegment.from_file(input_path)
        audio = audio.set_frame_rate(16000).set_channels(1)
        audio.export(temp_wav_path, format="wav")
        print("Audio normalized and exported successfully.")
    except Exception as e:
        print(f"Error processing audio with pydub: {e}")
        return

    # 3. Speech Recognition
    print("Running speech recognition...")
    recognizer = sr.Recognizer()
    try:
        with sr.AudioFile(temp_wav_path) as source:
            recognizer.adjust_for_ambient_noise(source, duration=0.5)
            audio_data = recognizer.record(source)
            
        print("Calling Google Speech API...")
        res = recognizer.recognize_google(audio_data, show_all=True)
        
        if res and 'alternative' in res and len(res['alternative']) > 0:
            best_alternative = res['alternative'][0]
            transcript = best_alternative.get('transcript', '')
            confidence = best_alternative.get('confidence', None)
            
            print("\n--- Transcription Success ---")
            print(f"Transcript: {transcript}")
            print(f"Confidence: {confidence * 100:.2f}%" if confidence is not None else "Confidence: N/A")
            print("-----------------------------\n")
            
            # Verify transcript has expected words from Harvard sentence
            if "canoe" in transcript.lower() or "birch" in transcript.lower():
                print("SUCCESS: Test passed! Recognized key words.")
            else:
                print("WARNING: Test ran but words did not match expected Harvard sentence.")
        else:
            print("ERROR: Speech recognition returned empty alternative list.")
    except Exception as e:
        print(f"Error during speech recognition: {e}")
        
    finally:
        # Cleanup temp file
        if os.path.exists(temp_wav_path):
            os.remove(temp_wav_path)
            print("Cleaned up temp file.")

if __name__ == "__main__":
    run_test()
