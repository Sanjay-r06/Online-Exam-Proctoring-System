import React, { useRef, useEffect, useState } from 'react';
import axios from 'axios';

function WebcamMonitor({ sessionId, studentInfo, onEndExam }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  
  const [status, setStatus] = useState('normal');
  const [message, setMessage] = useState('Initializing...');
  const [faceCount, setFaceCount] = useState(0);
  const [headPose, setHeadPose] = useState(null);
  const [violations, setViolations] = useState([]);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [focusLossCount, setFocusLossCount] = useState(0);
  
  // NEW: Auto-termination tracking
  const [warningCount, setWarningCount] = useState(0);
  const [shouldTerminate, setShouldTerminate] = useState(false);
  const MAX_WARNINGS = 5;

  useEffect(() => {
    startWebcam();
    setupBrowserMonitoring();
    
    const videoInterval = setInterval(() => {
      captureAndCheckFace();
    }, 2000);

    return () => {
      clearInterval(videoInterval);
      stopWebcam();
    };
  }, []);

  // NEW: Auto-terminate when threshold reached
  useEffect(() => {
    if (shouldTerminate) {
      handleAutoTermination();
    }
  }, [shouldTerminate]);

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      
      setMessage('Webcam started successfully');
    } catch (error) {
      setMessage('Error: Could not access webcam');
      console.error('Webcam error:', error);
    }
  };

  const stopWebcam = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const tracks = videoRef.current.srcObject.getTracks();
      tracks.forEach(track => track.stop());
    }
  };

  const captureAndCheckFace = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    if (shouldTerminate) return; // Don't check if already terminating

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = canvas.toDataURL('image/jpeg', 0.8);

    try {
      const response = await axios.post('http://localhost:5000/api/check-face', {
        image: imageData,
        session_id: sessionId
      });

      if (response.data.success) {
        setFaceCount(response.data.face_count);
        setStatus(response.data.status);
        setMessage(response.data.message);
        
        // NEW: Update warning count from backend
        if (response.data.warning_count !== undefined) {
          setWarningCount(response.data.warning_count);
        }
        
        // NEW: Check if should terminate
        if (response.data.should_terminate) {
          setShouldTerminate(true);
        }
        
        if (response.data.violations && response.data.violations.length > 0) {
          setViolations(prev => [...prev, ...response.data.violations]);
          
          // Show warning notification
          showWarningNotification(response.data.warning_count, response.data.remaining_warnings);
        }
        
        if (response.data.head_pose) {
          setHeadPose(response.data.head_pose);
        }
      }
    } catch (error) {
      console.error('Error checking face:', error);
      setMessage('Backend connection error');
    }
  };

  // NEW: Show progressive warnings
  const showWarningNotification = (count, remaining) => {
    if (count >= MAX_WARNINGS) {
      return; // Will be handled by auto-termination
    }
    
    if (remaining === 1) {
      alert(`🚨 FINAL WARNING!\n\nYou have 1 warning remaining.\nOne more violation will end your exam automatically.`);
    } else if (remaining <= 2) {
      alert(`⚠️ WARNING ${count}/${MAX_WARNINGS}\n\nYou have ${remaining} warnings remaining.\nContinued violations will result in exam termination.`);
    }
  };

  // NEW: Handle auto-termination
  const handleAutoTermination = async () => {
    alert(`🚨 EXAM TERMINATED\n\nYour exam has been automatically ended due to ${warningCount} violations.\n\nYour session will be flagged for review.`);
    
    try {
      await axios.post('http://localhost:5000/api/session/end', {
        session_id: sessionId,
        auto_terminated: true,
        termination_reason: `Exceeded maximum warnings (${warningCount}/${MAX_WARNINGS})`
      });
      
      // Redirect or trigger parent end exam handler
      if (onEndExam) {
        onEndExam();
      } else {
        window.location.href = '/';
      }
    } catch (error) {
      console.error('Error ending exam:', error);
      window.location.href = '/';
    }
  };

  const setupBrowserMonitoring = () => {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleFocusLoss);
    document.addEventListener('contextmenu', handleContextMenu);
  };

  const handleVisibilityChange = () => {
    if (document.hidden && !shouldTerminate) {
      setTabSwitchCount(prev => prev + 1);
      logViolation('TAB_SWITCHED', 'critical');
      alert('⚠️ Warning: Tab switching detected!');
    }
  };

  const handleFocusLoss = () => {
    if (!shouldTerminate) {
      setFocusLossCount(prev => prev + 1);
      logViolation('FOCUS_LOST', 'medium');
    }
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    if (!shouldTerminate) {
      logViolation('RIGHT_CLICK_ATTEMPTED', 'low');
    }
    return false;
  };

  const logViolation = async (type, severity) => {
    const violation = {
      type,
      severity,
      timestamp: new Date().toISOString()
    };
    
    setViolations(prev => [...prev, violation]);
    
    try {
      await axios.post('http://localhost:5000/api/log-violation', {
        session_id: sessionId,
        type,
        severity,
        details: {}
      });
    } catch (error) {
      console.error('Error logging violation:', error);
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'normal': return '#4CAF50';
      case 'warning': return '#FF9800';
      case 'violation': return '#F44336';
      default: return '#2196F3';
    }
  };

  // NEW: Get warning color based on count
  const getWarningColor = () => {
    if (warningCount >= MAX_WARNINGS) return '#F44336';
    if (warningCount >= 4) return '#FF5722';
    if (warningCount >= 2) return '#FF9800';
    return '#4CAF50';
  };

  return (
    <div style={{ padding: '20px', backgroundColor: '#f8fafc' }}>
      <h3 style={{ margin: '0 0 16px 0', color: '#1e293b' }}>
        📹 Monitoring
      </h3>
      
      {/* NEW: Warning Counter */}
      <div style={{
        padding: '12px 16px',
        marginBottom: '16px',
        backgroundColor: getWarningColor(),
        color: 'white',
        borderRadius: '10px',
        textAlign: 'center',
        fontWeight: '600',
        fontSize: '14px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        {warningCount >= MAX_WARNINGS ? '🚨' : warningCount >= 4 ? '⚠️' : '✓'} 
        {' '}Warnings: {warningCount} / {MAX_WARNINGS}
        {warningCount >= 3 && warningCount < MAX_WARNINGS && (
          <div style={{ fontSize: '12px', marginTop: '4px', opacity: 0.9 }}>
            {MAX_WARNINGS - warningCount} remaining!
          </div>
        )}
      </div>
      
      {/* Status Banner */}
      <div style={{
        padding: '12px',
        marginBottom: '16px',
        backgroundColor: getStatusColor(),
        color: 'white',
        borderRadius: '8px',
        textAlign: 'center',
        fontSize: '13px'
      }}>
        <div style={{ fontWeight: '600', marginBottom: '4px' }}>
          {status.toUpperCase()}
        </div>
        <div style={{ fontSize: '12px', opacity: 0.9 }}>
          {message}
        </div>
      </div>

      {/* Video Feed */}
      <div style={{ 
        border: '2px solid ' + getStatusColor(), 
        borderRadius: '8px',
        overflow: 'hidden',
        marginBottom: '16px',
        position: 'relative'
      }}>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{ width: '100%', display: 'block' }}
        />
        {/* Recording Indicator */}
        <div style={{
          position: 'absolute',
          top: '10px',
          right: '10px',
          backgroundColor: 'rgba(239, 68, 68, 0.9)',
          color: 'white',
          padding: '6px 12px',
          borderRadius: '6px',
          fontSize: '12px',
          fontWeight: '600',
          display: 'flex',
          alignItems: 'center',
          gap: '6px'
        }}>
          <span style={{
            width: '8px',
            height: '8px',
            backgroundColor: 'white',
            borderRadius: '50%',
            animation: 'pulse 1.5s infinite'
          }} />
          Recording
        </div>
      </div>

      {/* Metrics Grid */}
      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: '1fr 1fr', 
        gap: '8px',
        marginBottom: '16px'
      }}>
        <MetricCard title="Faces" value={faceCount} />
        <MetricCard 
          title="Violations" 
          value={violations.length} 
          color={violations.length > 0 ? '#F44336' : '#4CAF50'} 
        />
        <MetricCard title="Tab Switches" value={tabSwitchCount} color="#FF9800" />
        <MetricCard title="Focus Loss" value={focusLossCount} color="#FF5722" />
      </div>

      {/* Head Pose */}
      {headPose && (
        <div style={{
          padding: '12px',
          backgroundColor: 'white',
          borderRadius: '8px',
          marginBottom: '16px',
          border: '1px solid #e2e8f0'
        }}>
          <div style={{ 
            fontSize: '13px', 
            fontWeight: '600', 
            marginBottom: '8px',
            color: '#64748b'
          }}>
            Head Position:
          </div>
          <div style={{ 
            display: 'flex', 
            gap: '16px',
            fontSize: '12px',
            color: '#475569'
          }}>
            <div>↕️ {headPose.pitch.toFixed(1)}°</div>
            <div>↔️ {headPose.yaw.toFixed(1)}°</div>
            <div>↻ {headPose.roll.toFixed(1)}°</div>
          </div>
        </div>
      )}

      {/* Violations Log */}
      <div style={{
        backgroundColor: 'white',
        padding: '12px',
        borderRadius: '8px',
        maxHeight: '300px',
        overflowY: 'auto',
        border: '1px solid #e2e8f0'
      }}>
        <h4 style={{ 
          margin: '0 0 12px 0', 
          fontSize: '13px',
          color: '#64748b',
          fontWeight: '600'
        }}>
          Recent Violations ({violations.length})
        </h4>
        {violations.length === 0 ? (
          <p style={{ 
            color: '#94a3b8', 
            fontSize: '12px',
            textAlign: 'center',
            margin: '20px 0'
          }}>
            ✓ No violations detected
          </p>
        ) : (
          violations.slice(-5).reverse().map((v, i) => (
            <div key={i} style={{
              padding: '8px 10px',
              marginBottom: '6px',
              backgroundColor: v.severity === 'critical' ? '#fee2e2' : 
                             v.severity === 'high' ? '#fef3c7' : 
                             v.severity === 'medium' ? '#dbeafe' : '#f1f5f9',
              borderRadius: '6px',
              borderLeft: `3px solid ${
                v.severity === 'critical' ? '#ef4444' : 
                v.severity === 'high' ? '#f59e0b' : 
                v.severity === 'medium' ? '#3b82f6' : '#94a3b8'
              }`,
              fontSize: '12px'
            }}>
              <div style={{ fontWeight: '600', color: '#1e293b' }}>
                {v.type?.replace(/_/g, ' ')}
              </div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                {v.severity}
              </div>
            </div>
          ))
        )}
      </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* CSS Animation */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}

function MetricCard({ title, value, color = '#3b82f6' }) {
  return (
    <div style={{
      padding: '10px',
      backgroundColor: color,
      color: 'white',
      borderRadius: '8px',
      textAlign: 'center',
      boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
    }}>
      <div style={{ fontSize: '20px', fontWeight: '700' }}>{value}</div>
      <div style={{ fontSize: '11px', opacity: 0.9, marginTop: '2px' }}>{title}</div>
    </div>
  );
}

export default WebcamMonitor;