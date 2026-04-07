import React, { useState } from 'react';

function Login({ onLogin }) {
  const [formData, setFormData] = useState({
    studentName: '',
    studentId: '',
    examCode: ''  // CHANGED: from examName to examCode
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (formData.studentName && formData.studentId && formData.examCode) {
      onLogin(formData);
    } else {
      alert('Please fill in all fields');
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '20px'
    }}>
      <div style={{
        backgroundColor: 'white',
        padding: '40px',
        borderRadius: '16px',
        boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        width: '100%',
        maxWidth: '450px'
      }}>
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '30px' }}>
          <div style={{
            width: '80px',
            height: '80px',
            margin: '0 auto 20px',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            borderRadius: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '40px'
          }}>
            🎓
          </div>
          <h2 style={{ margin: 0, fontSize: '28px', color: '#2d3748' }}>
            Student Login
          </h2>
          <p style={{ margin: '8px 0 0', color: '#64748b', fontSize: '15px' }}>
            Enter your details to start the exam
          </p>
        </div>
        
        <form onSubmit={handleSubmit}>
          {/* Student Name */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ 
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '8px',
              fontWeight: '600',
              color: '#4a5568',
              fontSize: '14px'
            }}>
              <span style={{ fontSize: '18px' }}>👤</span>
              Full Name
            </label>
            <input
              type="text"
              name="studentName"
              value={formData.studentName}
              onChange={handleChange}
              placeholder="Enter your full name"
              style={{
                width: '100%',
                padding: '14px 16px',
                border: '2px solid #e2e8f0',
                borderRadius: '10px',
                fontSize: '15px',
                boxSizing: 'border-box',
                transition: 'all 0.3s ease'
              }}
              onFocus={(e) => e.target.style.borderColor = '#667eea'}
              onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
              required
            />
          </div>

          {/* Student ID */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ 
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '8px',
              fontWeight: '600',
              color: '#4a5568',
              fontSize: '14px'
            }}>
              <span style={{ fontSize: '18px' }}>🎫</span>
              Student ID
            </label>
            <input
              type="text"
              name="studentId"
              value={formData.studentId}
              onChange={handleChange}
              placeholder="e.g., CS123456"
              style={{
                width: '100%',
                padding: '14px 16px',
                border: '2px solid #e2e8f0',
                borderRadius: '10px',
                fontSize: '15px',
                boxSizing: 'border-box',
                transition: 'all 0.3s ease'
              }}
              onFocus={(e) => e.target.style.borderColor = '#667eea'}
              onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
              required
            />
          </div>

          {/* Exam Code - CHANGED FROM DROPDOWN */}
          <div style={{ marginBottom: '30px' }}>
            <label style={{ 
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '8px',
              fontWeight: '600',
              color: '#4a5568',
              fontSize: '14px'
            }}>
              <span style={{ fontSize: '18px' }}>📋</span>
              Exam Code
            </label>
            <input
              type="text"
              name="examCode"
              value={formData.examCode}
              onChange={(e) => {
                // Auto-uppercase the exam code
                const upperValue = e.target.value.toUpperCase();
                setFormData({ ...formData, examCode: upperValue });
              }}
              placeholder="e.g., DS-MT-2024"
              style={{
                width: '100%',
                padding: '14px 16px',
                border: '2px solid #e2e8f0',
                borderRadius: '10px',
                fontSize: '15px',
                boxSizing: 'border-box',
                transition: 'all 0.3s ease',
                textTransform: 'uppercase',
                fontWeight: '600',
                letterSpacing: '0.5px'
              }}
              onFocus={(e) => e.target.style.borderColor = '#667eea'}
              onBlur={(e) => e.target.style.borderColor = '#e2e8f0'}
              required
            />
            <p style={{ 
              margin: '8px 0 0', 
              fontSize: '12px', 
              color: '#94a3b8',
              fontStyle: 'italic'
            }}>
              Enter the exam code provided by your instructor
            </p>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            style={{
              width: '100%',
              padding: '16px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '10px',
              fontSize: '16px',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              position: 'relative',
              overflow: 'hidden'
            }}
            onMouseOver={(e) => {
              e.target.style.transform = 'translateY(-2px)';
              e.target.style.boxShadow = '0 8px 20px rgba(102, 126, 234, 0.4)';
            }}
            onMouseOut={(e) => {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = 'none';
            }}
          >
            🚀 Start Exam
          </button>
        </form>

        {/* Warning Notice */}
        <div style={{
          marginTop: '30px',
          padding: '16px',
          backgroundColor: '#fef3c7',
          borderLeft: '4px solid #f59e0b',
          borderRadius: '8px',
          fontSize: '13px',
          color: '#92400e'
        }}>
          <div style={{ 
            fontWeight: '700',
            marginBottom: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <span>⚠️</span> Important Notice
          </div>
          <ul style={{ marginTop: '10px', paddingLeft: '20px', marginBottom: 0, lineHeight: '1.6' }}>
            <li>Ensure your webcam and microphone are working</li>
            <li>You will be monitored throughout the exam</li>
            <li>Keep your face visible and look at the screen</li>
            <li>Any suspicious activity will be recorded</li>
          </ul>
        </div>

        {/* Quick Links */}
        <div style={{
          marginTop: '24px',
          paddingTop: '24px',
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: '13px'
        }}>
          <a 
            href="/admin" 
            style={{ 
              color: '#667eea', 
              textDecoration: 'none',
              fontWeight: '500'
            }}
            onMouseOver={(e) => e.target.style.textDecoration = 'underline'}
            onMouseOut={(e) => e.target.style.textDecoration = 'none'}
          >
            Admin Dashboard →
          </a>
          <a 
            href="/examiner" 
            style={{ 
              color: '#667eea', 
              textDecoration: 'none',
              fontWeight: '500'
            }}
            onMouseOver={(e) => e.target.style.textDecoration = 'underline'}
            onMouseOut={(e) => e.target.style.textDecoration = 'none'}
          >
            Examiner Portal →
          </a>
        </div>
      </div>
    </div>
  );
}

export default Login;