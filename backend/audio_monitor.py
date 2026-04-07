"""
Audio Monitoring Module
Detects voice activity and unusual sounds
"""

import webrtcvad
import numpy as np
from collections import deque

class AudioMonitor:
    def __init__(self, sample_rate=16000, frame_duration=30):
        """
        Initialize audio monitor
        
        Args:
            sample_rate: Audio sample rate (16000 Hz for WebRTC VAD)
            frame_duration: Frame duration in ms (10, 20, or 30)
        """
        self.sample_rate = sample_rate
        self.frame_duration = frame_duration
        
        # Initialize WebRTC VAD (mode 3 = most aggressive)
        self.vad = webrtcvad.Vad(3)
        
        # Detection window for smoothing
        self.detection_window = deque(maxlen=10)
        
        # Baseline values (calibrated during silence)
        self.baseline_rms = 0.01
        
        # Thresholds
        self.VOICE_CONFIDENCE_THRESHOLD = 0.5
        self.SOUND_SPIKE_THRESHOLD = 3.0  # 3x baseline
        
        # State tracking
        self.consecutive_voice_frames = 0
        self.VOICE_DURATION_THRESHOLD = 5  # 5 consecutive detections
    
    def calibrate(self, silent_chunks):
        """
        Calibrate baseline during silent period
        
        Args:
            silent_chunks: List of audio chunks during silence
        """
        rms_values = []
        
        for chunk in silent_chunks:
            audio_array = np.frombuffer(chunk, dtype=np.int16).astype(np.float32) / 32768.0
            rms = np.sqrt(np.mean(audio_array ** 2))
            rms_values.append(rms)
        
        if rms_values:
            self.baseline_rms = np.mean(rms_values)
    
    def process_audio(self, audio_chunk):
        """
        Process audio chunk and detect voice activity
        
        Args:
            audio_chunk: Raw PCM audio bytes (16-bit)
            
        Returns:
            dict: Detection results
        """
        result = {
            'is_voice_detected': False,
            'confidence': 0.0,
            'rms_level': 0.0,
            'violations': []
        }
        
        try:
            # Ensure correct frame length
            frame_length = int(self.sample_rate * self.frame_duration / 1000)
            expected_bytes = frame_length * 2  # 16-bit PCM
            
            if len(audio_chunk) != expected_bytes:
                if len(audio_chunk) < expected_bytes:
                    audio_chunk = audio_chunk + b'\x00' * (expected_bytes - len(audio_chunk))
                else:
                    audio_chunk = audio_chunk[:expected_bytes]
            
            # WebRTC VAD
            is_speech = self.vad.is_speech(audio_chunk, self.sample_rate)
            
            # Convert to numpy for analysis
            audio_array = np.frombuffer(audio_chunk, dtype=np.int16).astype(np.float32) / 32768.0
            
            # Calculate RMS energy
            rms = np.sqrt(np.mean(audio_array ** 2))
            rms_normalized = rms / self.baseline_rms if self.baseline_rms > 0 else 0
            
            result['rms_level'] = float(rms_normalized)
            
            # Calculate confidence
            if is_speech:
                confidence = 0.6 + 0.4 * min(1.0, rms_normalized)
            else:
                confidence = 0.3 * min(1.0, rms_normalized)
            
            result['confidence'] = float(confidence)
            
            # Voice detection with smoothing
            is_voice = is_speech and confidence > self.VOICE_CONFIDENCE_THRESHOLD
            self.detection_window.append(is_voice)
            
            # Require majority in window
            smoothed_detection = sum(self.detection_window) >= 6
            
            if smoothed_detection:
                self.consecutive_voice_frames += 1
                
                if self.consecutive_voice_frames >= self.VOICE_DURATION_THRESHOLD:
                    result['is_voice_detected'] = True
                    result['violations'].append({
                        'type': 'VOICE_DETECTED',
                        'severity': 'high',
                        'confidence': confidence
                    })
            else:
                self.consecutive_voice_frames = 0
            
            # Detect sound spikes
            if rms_normalized > self.SOUND_SPIKE_THRESHOLD:
                result['violations'].append({
                    'type': 'UNUSUAL_SOUND',
                    'severity': 'medium',
                    'level': rms_normalized
                })
        
        except Exception as e:
            result['error'] = str(e)
        
        return result
