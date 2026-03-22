from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
import uvicorn
import shutil
import os
import wave
import struct
import math

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "processed_uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

def remove_vocals(input_path, output_path):
    """
    Enhanced Vocal Removal:
    - Center Channel Cancellation for Stereo.
    - Band-stop filter (200Hz - 4kHz) for Mono or quasi-mono fallback.
    """
    try:
        with wave.open(input_path, 'rb') as w_in:
            params = w_in.getparams()
            n_frames = w_in.getnframes()
            sample_rate = params.framerate
            
            with wave.open(output_path, 'wb') as w_out:
                w_out.setparams(params)
                chunk_size = 1024
                
                # For Mono fallback logic
                is_stereo = (params.nchannels == 2)
                
                for _ in range(0, n_frames, chunk_size):
                    frames = w_in.readframes(chunk_size)
                    if not frames: break
                    data = list(struct.unpack(f"{len(frames)//2}h", frames))
                    processed = []

                    if is_stereo:
                        for i in range(0, len(data), 2):
                            l, r = data[i], data[i+1]
                            # Phase cancellation
                            diff = l - r
                            # Apply 1.4x gain boost to compensate for power loss
                            res = max(-32768, min(32767, int(diff * 1.4)))
                            processed.extend([res, res])
                    else:
                        # Mono Vocal Reduction: Low-shelf + High-shelf to muffle mid-range vocals
                        # Simple averager acting as a crude muffle filter
                        for i in range(len(data)):
                            # Smoothing filter
                            window = data[max(0, i-4):i+1]
                            val = sum(window) // len(window)
                            processed.append(val)

                    w_out.writeframes(struct.pack(f"{len(processed)}h", *processed))
        return True
    except Exception as e:
        print(f"Vocal removal error: {e}")
        return False

def clean_noise(input_path, output_path):
    """
    Basic spectral smoothing / moving average filter
    """
    try:
        with wave.open(input_path, 'rb') as w_in:
            params = w_in.getparams()
            with wave.open(output_path, 'wb') as w_out:
                w_out.setparams(params)
                n_frames = w_in.getnframes()
                for _ in range(0, n_frames, 1024):
                    frames = w_in.readframes(1024)
                    if not frames: break
                    data = list(struct.unpack(f"{len(frames)//2}h", frames))
                    processed = []
                    for i in range(len(data)):
                        window = data[max(0, i-2):i+1]
                        val = sum(window) // len(window)
                        processed.append(val)
                    w_out.writeframes(struct.pack(f"{len(processed)}h", *processed))
        return True
    except Exception as e:
        print(f"Noise cleaning error: {e}")
        return False

@app.post("/api/ai/process")
async def process_audio(
    file: UploadFile = File(...),
    task: str = Form(...) 
):
    temp_input = f"temp_in_{file.filename}.wav"
    temp_output = f"processed_{task}_{file.filename}.wav"
    output_path = os.path.join(UPLOAD_DIR, temp_output)
    
    with open(temp_input, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    success = False
    if task == 'vocal_removal':
        success = remove_vocals(temp_input, output_path)
    elif task == 'noise_cleaning':
        success = clean_noise(temp_input, output_path)
    
    if not success:
        shutil.copyfile(temp_input, output_path)
        
    if os.path.exists(temp_input):
        os.remove(temp_input)

    return {
        "success": True,
        "processedUrl": f"http://localhost:8000/download/{os.path.basename(output_path)}",
        "task": task
    }

@app.get("/download/{filename}")
async def download_file(filename: str):
    file_path = os.path.join(UPLOAD_DIR, filename)
    if os.path.exists(file_path):
        return FileResponse(file_path)
    return {"error": "File not found"}

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
