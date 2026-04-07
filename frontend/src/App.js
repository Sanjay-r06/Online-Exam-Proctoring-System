import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './App.css';
import Login from './components/Login';
import WebcamMonitor from './components/WebcamMonitor';
import AdminDashboard from './components/AdminDashboard';
import ExamPortal from './components/ExamPortal';  // NEW: Examiner portal
import StudentPortal from './components/studentportal';  // NEW: Student exam

function App() {
  return (
    <Router>
      <Routes>
        {/* Login Page */}
        <Route path="/" element={<LoginPage />} />
        
        {/* Student Exam Page (with monitoring) */}
        <Route path="/exam" element={<ExamPage />} />
        
        {/* Admin Dashboard */}
        <Route path="/admin" element={<AdminPage />} />
        
        {/* Examiner Portal (Create Exams) */}
        <Route path="/examiner" element={<ExaminerPage />} />
      </Routes>
    </Router>
  );
}

// Login Page Component
function LoginPage() {
  const navigate = useNavigate();

  const handleLogin = async (formData) => {
    try {
      // Start session
      const response = await axios.post('http://localhost:5000/api/session/start', {
        student_name: formData.studentName,
        student_id: formData.studentId,
        exam_name: formData.examCode  // This is the exam code
      });

      if (response.data.success) {
        // Navigate to exam page with session data
        navigate('/exam', {
          state: {
            sessionId: response.data.session_id,
            examCode: formData.examCode,
            studentInfo: {
              name: formData.studentName,
              id: formData.studentId
            }
          }
        });
      } else {
        alert('Failed to start session');
      }
    } catch (error) {
      console.error('Login error:', error);
      alert('Error starting exam session. Make sure backend is running!');
    }
  };

  return <Login onLogin={handleLogin} />;
}

// Exam Page Component (Student taking exam with monitoring)
function ExamPage() {
  const [location, setLocation] = React.useState(null);
  const navigate = useNavigate();

  React.useEffect(() => {
    // Get data from navigation state
    const navState = window.history.state?.usr;
    if (navState) {
      setLocation(navState);
    } else {
      // No session data, redirect to login
      alert('No session data found. Please login first.');
      navigate('/');
    }
  }, [navigate]);

  const handleEndExam = async () => {
    if (!location) return;

    try {
      const response = await axios.post('http://localhost:5000/api/session/end', {
        session_id: location.sessionId
      });

      if (response.data.success) {
        alert(`Exam submitted successfully!
Suspicion Score: ${response.data.suspicion_score.toFixed(1)}
Risk Level: ${response.data.risk_level}
Total Violations: ${response.data.total_violations}`);
        navigate('/');
      }
    } catch (error) {
      console.error('Error ending exam:', error);
      alert('Error submitting exam');
    }
  };

  if (!location) {
    return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;
  }

  return (
    <>
      {/* Header */}
      <header style={{ 
        backgroundColor: '#282c34', 
        padding: '15px 20px', 
        color: 'white',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        position: 'sticky',
        top: 0,
        zIndex: 1000
      }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px' }}>
            AI Exam Proctoring System
          </h1>
          <p style={{ margin: '5px 0 0 0', fontSize: '14px', opacity: 0.8 }}>
            {location.studentInfo.name} | Exam Code: {location.examCode}
          </p>
        </div>
        <button onClick={handleEndExam} style={{
          padding: '10px 20px',
          backgroundColor: '#F44336',
          color: 'white',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer',
          fontSize: '14px',
          fontWeight: '500'
        }}>
          End Exam
        </button>
      </header>
      
      {/* Main Content - Split View */}
      <div style={{ display: 'flex', height: 'calc(100vh - 70px)' }}>
        {/* Left Side: Student Exam (Questions) */}
        <div style={{ flex: '1', overflowY: 'auto' }}>
          <StudentPortal 
            sessionId={location.sessionId}
            examCode={location.examCode}
            studentInfo={location.studentInfo}
          />
        </div>
        
        {/* Right Side: Monitoring */}
        <div style={{ width: '400px', borderLeft: '1px solid #ddd', overflowY: 'auto' }}>
          <WebcamMonitor 
            sessionId={location.sessionId}
            studentInfo={location.studentInfo}
            onEndExam={handleEndExam}
          />
        </div>
      </div>
    </>
  );
}

// Admin Page Component
function AdminPage() {
  return (
    <>
      <header style={{ 
        backgroundColor: '#282c34', 
        padding: '20px', 
        color: 'white'
      }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          maxWidth: '1400px',
          margin: '0 auto'
        }}>
          <h1 style={{ margin: 0 }}>Admin Dashboard</h1>
          <Link to="/" style={{ 
            color: 'white', 
            textDecoration: 'none',
            padding: '8px 16px',
            backgroundColor: 'rgba(255,255,255,0.1)',
            borderRadius: '4px'
          }}>
            ← Back to Login
          </Link>
        </div>
      </header>
      <AdminDashboard />
    </>
  );
}

// Examiner Page Component
function ExaminerPage() {
  return (
    <>
      <header style={{ 
        backgroundColor: '#282c34', 
        padding: '20px', 
        color: 'white'
      }}>
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          maxWidth: '1400px',
          margin: '0 auto'
        }}>
          <h1 style={{ margin: 0 }}>Examiner Portal</h1>
          <Link to="/" style={{ 
            color: 'white', 
            textDecoration: 'none',
            padding: '8px 16px',
            backgroundColor: 'rgba(255,255,255,0.1)',
            borderRadius: '4px'
          }}>
            ← Back to Login
          </Link>
        </div>
      </header>
      <ExamPortal />
    </>
  );
}

export default App;