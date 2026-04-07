import React, { useState, useEffect } from 'react';
import axios from 'axios';

function AdminDashboard() {
  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [violations, setViolations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/sessions');
      if (response.data.success) {
        setSessions(response.data.sessions);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      setLoading(false);
    }
  };

  const viewSession = async (sessionId) => {
    try {
      const response = await axios.get(`http://localhost:5000/api/session/${sessionId}`);
      if (response.data.success) {
        setSelectedSession(response.data.session);
        setViolations(response.data.violations);
      }
    } catch (error) {
      console.error('Error fetching session details:', error);
    }
  };

  const getRiskLevel = (score) => {
    if (score < 20) return { level: 'LOW', color: '#4CAF50' };
    if (score < 50) return { level: 'MEDIUM', color: '#FF9800' };
    if (score < 75) return { level: 'HIGH', color: '#F44336' };
    return { level: 'CRITICAL', color: '#9C27B0' };
  };

  if (loading) {
    return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;
  }

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      <h1>Admin Dashboard</h1>
      <p style={{ color: '#666', marginBottom: '30px' }}>
        Review exam sessions and violations
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
        <div>
          <h2 style={{ fontSize: '20px', marginBottom: '15px' }}>Exam Sessions</h2>
          <div style={{ 
            backgroundColor: 'white',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
          }}>
            {sessions.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#666' }}>
                No sessions found. Start an exam first!
              </div>
            ) : (
              sessions.map(session => {
                const risk = getRiskLevel(session.suspicion_score);
                return (
                  <div
                    key={session.id}
                    onClick={() => viewSession(session.id)}
                    style={{
                      padding: '15px',
                      borderBottom: '1px solid #eee',
                      cursor: 'pointer',
                      backgroundColor: selectedSession?.id === session.id ? '#f5f5f5' : 'white'
                    }}
                  >
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: '8px'
                    }}>
                      <strong>{session.student_name}</strong>
                      <span style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        backgroundColor: risk.color,
                        color: 'white'
                      }}>
                        {risk.level}
                      </span>
                    </div>
                    <div style={{ fontSize: '13px', color: '#666' }}>
                      {session.exam_name}
                    </div>
                    <div style={{ fontSize: '12px', color: '#999', marginTop: '5px' }}>
                      ID: {session.student_id} | Score: {session.suspicion_score.toFixed(1)}
                    </div>
                    <div style={{ fontSize: '12px', color: '#999' }}>
                      Violations: {session.violation_count}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div>
          {selectedSession ? (
            <>
              <div style={{
                backgroundColor: 'white',
                padding: '20px',
                borderRadius: '8px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                marginBottom: '20px'
              }}>
                <h2 style={{ marginTop: 0 }}>Session Details</h2>
                
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px', marginBottom: '20px' }}>
                  <div>
                    <label style={{ fontSize: '12px', color: '#666' }}>Student Name</label>
                    <div style={{ fontSize: '16px', fontWeight: '500' }}>
                      {selectedSession.student_name}
                    </div>
                  </div>
                  
                  <div>
                    <label style={{ fontSize: '12px', color: '#666' }}>Student ID</label>
                    <div style={{ fontSize: '16px', fontWeight: '500' }}>
                      {selectedSession.student_id}
                    </div>
                  </div>
                  
                  <div>
                    <label style={{ fontSize: '12px', color: '#666' }}>Exam Name</label>
                    <div style={{ fontSize: '16px', fontWeight: '500' }}>
                      {selectedSession.exam_name}
                    </div>
                  </div>
                  
                  <div>
                    <label style={{ fontSize: '12px', color: '#666' }}>Status</label>
                    <div style={{ fontSize: '16px', fontWeight: '500' }}>
                      {selectedSession.status}
                    </div>
                  </div>
                </div>

                <div style={{ 
                  padding: '20px',
                  backgroundColor: getRiskLevel(selectedSession.suspicion_score).color,
                  color: 'white',
                  borderRadius: '8px',
                  textAlign: 'center'
                }}>
                  <div style={{ fontSize: '14px', opacity: 0.9 }}>Suspicion Score</div>
                  <div style={{ fontSize: '48px', fontWeight: 'bold' }}>
                    {selectedSession.suspicion_score.toFixed(1)}
                  </div>
                  <div style={{ fontSize: '18px', fontWeight: '500' }}>
                    {getRiskLevel(selectedSession.suspicion_score).level} RISK
                  </div>
                </div>
              </div>

              <div style={{
                backgroundColor: 'white',
                padding: '20px',
                borderRadius: '8px',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
              }}>
                <h3 style={{ marginTop: 0 }}>
                  Violations Timeline ({violations.length})
                </h3>
                
                {violations.length === 0 ? (
                  <div style={{ 
                    padding: '40px', 
                    textAlign: 'center', 
                    color: '#4CAF50' 
                  }}>
                    ✅ No violations detected
                  </div>
                ) : (
                  <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    {violations.map((violation, index) => (
                      <div
                        key={index}
                        style={{
                          padding: '15px',
                          marginBottom: '10px',
                          backgroundColor: '#f9f9f9',
                          borderRadius: '4px',
                          borderLeft: `4px solid ${
                            violation.severity === 'critical' ? '#9C27B0' :
                            violation.severity === 'high' ? '#F44336' :
                            violation.severity === 'medium' ? '#FF9800' : '#2196F3'
                          }`
                        }}
                      >
                        <div style={{ 
                          display: 'flex', 
                          justifyContent: 'space-between',
                          marginBottom: '8px'
                        }}>
                          <strong>{violation.violation_type.replace(/_/g, ' ')}</strong>
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 'bold',
                            backgroundColor: violation.severity === 'critical' ? '#9C27B0' :
                                           violation.severity === 'high' ? '#F44336' :
                                           violation.severity === 'medium' ? '#FF9800' : '#2196F3',
                            color: 'white'
                          }}>
                            {violation.severity.toUpperCase()}
                          </span>
                        </div>
                        
                        <div style={{ fontSize: '12px', color: '#666' }}>
                          {new Date(violation.timestamp).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div style={{
              backgroundColor: 'white',
              padding: '60px',
              borderRadius: '8px',
              boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
              textAlign: 'center',
              color: '#666'
            }}>
              Select a session to view details
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminDashboard;