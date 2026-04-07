import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';

const StudentPortal = ({ sessionId, examCode, studentInfo }) => {
  const [exam, setExam] = useState(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [examEnded, setExamEnded] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const timerRef = useRef(null);
  const saveTimeoutRef = useRef(null);

  // Load exam on mount
  useEffect(() => {
    loadExam();
    
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, []);

  // Timer countdown
  useEffect(() => {
    if (exam && timeRemaining > 0 && !examEnded) {
      timerRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            handleAutoSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => clearInterval(timerRef.current);
    }
  }, [exam, timeRemaining, examEnded]);

  const loadExam = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`http://localhost:5000/api/exam/${examCode}`);
      setExam(response.data);
      setTimeRemaining(response.data.duration * 60);
      setLoading(false);
    } catch (error) {
      console.error('Error loading exam:', error);
      alert('Error loading exam: ' + (error.response?.data?.error || error.message));
      setLoading(false);
    }
  };

  const handleAnswerChange = (questionId, answer) => {
    setAnswers({
      ...answers,
      [questionId]: answer
    });

    // Debounced auto-save (1 second after user stops typing)
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      saveAnswer(questionId, answer);
    }, 1000);
  };

  const saveAnswer = async (questionId, answer) => {
    try {
      await axios.post('http://localhost:5000/api/exam/submit-answer', {
        session_id: sessionId,
        question_id: questionId,
        answer: answer
      });
      console.log('Answer saved:', questionId);
    } catch (error) {
      console.error('Error saving answer:', error);
    }
  };

  const handleAutoSubmit = async () => {
    if (examEnded) return;
    
    setExamEnded(true);
    clearInterval(timerRef.current);
    
    alert('⏰ Time is up! Your exam has been submitted automatically.');
    
    await submitExam(true);
  };

  const handleManualSubmit = async () => {
    const unansweredCount = exam.questions.length - Object.keys(answers).length;
    
    let confirmMessage = `Are you sure you want to submit?\n\n`;
    confirmMessage += `Answered: ${Object.keys(answers).length}/${exam.questions.length} questions\n`;
    if (unansweredCount > 0) {
      confirmMessage += `Unanswered: ${unansweredCount} questions\n`;
    }
    confirmMessage += `Time remaining: ${formatTime(timeRemaining)}`;
    
    const confirmSubmit = window.confirm(confirmMessage);
    
    if (!confirmSubmit) return;
    
    setExamEnded(true);
    clearInterval(timerRef.current);
    
    await submitExam(false);
  };

  const submitExam = async (autoTerminated) => {
    try {
      // Grade exam (MCQs auto-graded)
      await axios.post(`http://localhost:5000/api/exam/grade/${sessionId}`);
      
      // End session
      const endResponse = await axios.post('http://localhost:5000/api/session/end', {
        session_id: sessionId,
        auto_terminated: autoTerminated,
        termination_reason: autoTerminated ? 'Time limit reached' : 'Manually submitted'
      });
      
      alert(`Exam submitted successfully!\n\nYour suspicion score: ${endResponse.data.suspicion_score}\nRisk Level: ${endResponse.data.risk_level}`);
      
      // Redirect to home
      window.location.href = '/';
      
    } catch (error) {
      console.error('Error submitting exam:', error);
      alert('Error submitting exam. Please contact administrator.');
    }
  };

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const goToQuestion = (index) => {
    setCurrentQuestionIndex(index);
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < exam.questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
    }
  };

  const previousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
    }
  };

  if (loading) {
    return (
      <div style={styles.loading}>
        <div style={styles.spinner}></div>
        <p>Loading exam...</p>
      </div>
    );
  }

  if (!exam) {
    return (
      <div style={styles.error}>
        <h2>❌ Exam not found</h2>
        <p>Please check the exam code and try again.</p>
      </div>
    );
  }

  const currentQuestion = exam.questions[currentQuestionIndex];
  const isAnswered = answers[currentQuestion.id];

  return (
    <div style={styles.container}>
      {/* Header with Timer */}
      <div style={styles.header}>
        <div style={styles.examInfo}>
          <h2 style={styles.examTitle}>{exam.exam_name}</h2>
          <p style={styles.examMeta}>
            Student: {studentInfo?.name || 'N/A'} | Total Marks: {exam.total_marks}
          </p>
        </div>
        
        <div style={{
          ...styles.timer,
          background: timeRemaining < 300 ? '#fee2e2' : timeRemaining < 600 ? '#fef3c7' : '#d1fae5',
          color: timeRemaining < 300 ? '#991b1b' : timeRemaining < 600 ? '#92400e' : '#065f46'
        }}>
          <svg viewBox="0 0 24 24" style={styles.timerIcon}>
            <path d="M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61l1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42C16.07 4.74 14.12 4 12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9 9-4.03 9-9c0-2.12-.74-4.07-1.97-5.61z" fill="currentColor"/>
          </svg>
          <span style={styles.timerText}>{formatTime(timeRemaining)}</span>
        </div>
      </div>

      <div style={styles.content}>
        {/* Question Navigation Sidebar */}
        <div style={styles.sidebar}>
          <h3 style={styles.sidebarTitle}>Questions</h3>
          <div style={styles.questionGrid}>
            {exam.questions.map((q, index) => (
              <button
                key={q.id}
                style={{
                  ...styles.navBtn,
                  ...(currentQuestionIndex === index ? styles.navBtnActive : {}),
                  ...(answers[q.id] ? styles.navBtnAnswered : {})
                }}
                onClick={() => goToQuestion(index)}
              >
                {index + 1}
              </button>
            ))}
          </div>
          
          <div style={styles.stats}>
            <div style={styles.statItem}>
              <span style={styles.statLabel}>Answered:</span>
              <span style={styles.statValue}>{Object.keys(answers).length}/{exam.questions.length}</span>
            </div>
            <div style={styles.statItem}>
              <span style={styles.statLabel}>Remaining:</span>
              <span style={styles.statValue}>{exam.questions.length - Object.keys(answers).length}</span>
            </div>
          </div>

          <button 
            style={styles.submitBtn} 
            onClick={handleManualSubmit}
            disabled={examEnded}
          >
            📤 Submit Exam
          </button>
        </div>

        {/* Current Question */}
        <div style={styles.questionContainer}>
          <div style={styles.qHeader}>
            <span style={styles.qNumber}>
              Question {currentQuestionIndex + 1} of {exam.questions.length}
            </span>
            <span style={styles.qMarks}>{currentQuestion.marks} marks</span>
          </div>

          <div style={styles.qText}>
            {currentQuestion.questionText}
          </div>

          {/* MCQ Options */}
          {currentQuestion.type === 'mcq' && (
            <div style={styles.mcqOptions}>
              {currentQuestion.options.map((option, index) => {
                const optionLetter = String.fromCharCode(65 + index);
                const isSelected = answers[currentQuestion.id] === optionLetter;
                return (
                  <label 
                    key={index} 
                    style={{
                      ...styles.optionLabel,
                      ...(isSelected ? styles.optionSelected : {})
                    }}
                  >
                    <input
                      type="radio"
                      name={`question-${currentQuestion.id}`}
                      value={optionLetter}
                      checked={isSelected}
                      onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                      disabled={examEnded}
                      style={styles.optionRadio}
                    />
                    <span style={styles.optionLetter}>{optionLetter}</span>
                    <span style={styles.optionText}>{option}</span>
                  </label>
                );
              })}
            </div>
          )}

          {/* Short Answer */}
          {currentQuestion.type === 'short_answer' && (
            <div style={styles.shortAnswer}>
              <textarea
                value={answers[currentQuestion.id] || ''}
                onChange={(e) => handleAnswerChange(currentQuestion.id, e.target.value)}
                placeholder="Type your answer here..."
                rows="8"
                style={styles.textarea}
                disabled={examEnded}
              />
              <p style={styles.charCount}>
                {(answers[currentQuestion.id] || '').length} characters
              </p>
            </div>
          )}

          {/* Navigation Buttons */}
          <div style={styles.controls}>
            <button 
              style={{...styles.btnSecondary, ...(currentQuestionIndex === 0 || examEnded ? styles.btnDisabled : {})}}
              onClick={previousQuestion}
              disabled={currentQuestionIndex === 0 || examEnded}
            >
              ← Previous
            </button>

            {isAnswered && (
              <span style={styles.savedIndicator}>✓ Answer saved</span>
            )}

            <button 
              style={{...styles.btnPrimary, ...(currentQuestionIndex === exam.questions.length - 1 || examEnded ? styles.btnDisabled : {})}}
              onClick={nextQuestion}
              disabled={currentQuestionIndex === exam.questions.length - 1 || examEnded}
            >
              Next →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Inline Styles
const styles = {
  container: {
    minHeight: '100vh',
    background: '#f8fafc',
    display: 'flex',
    flexDirection: 'column'
  },
  loading: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f8fafc'
  },
  spinner: {
    width: '60px',
    height: '60px',
    border: '5px solid #e2e8f0',
    borderTopColor: '#667eea',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite'
  },
  error: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#f8fafc'
  },
  header: {
    background: 'white',
    borderBottom: '1px solid #e2e8f0',
    padding: '20px 32px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
  },
  examInfo: {},
  examTitle: {
    fontSize: '20px',
    fontWeight: '600',
    color: '#1e293b',
    margin: '0 0 4px 0'
  },
  examMeta: {
    fontSize: '14px',
    color: '#64748b',
    margin: 0
  },
  timer: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px 20px',
    borderRadius: '10px',
    fontWeight: '600'
  },
  timerIcon: {
    width: '24px',
    height: '24px'
  },
  timerText: {
    fontSize: '18px',
    fontVariantNumeric: 'tabular-nums'
  },
  content: {
    display: 'grid',
    gridTemplateColumns: '280px 1fr',
    gap: '24px',
    padding: '24px',
    maxWidth: '1400px',
    margin: '0 auto',
    width: '100%',
    flex: 1
  },
  sidebar: {
    background: 'white',
    borderRadius: '16px',
    padding: '24px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #e2e8f0',
    height: 'fit-content',
    position: 'sticky',
    top: '100px'
  },
  sidebarTitle: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#1e293b',
    margin: '0 0 16px 0'
  },
  questionGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '8px',
    marginBottom: '20px'
  },
  navBtn: {
    aspectRatio: '1',
    border: '2px solid #e2e8f0',
    background: 'white',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    color: '#64748b',
    cursor: 'pointer',
    transition: 'all 0.2s'
  },
  navBtnActive: {
    borderColor: '#667eea',
    background: '#667eea',
    color: 'white'
  },
  navBtnAnswered: {
    borderColor: '#10b981',
    background: '#d1fae5',
    color: '#065f46'
  },
  stats: {
    padding: '16px',
    background: '#f8fafc',
    borderRadius: '10px',
    marginBottom: '20px'
  },
  statItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 0'
  },
  statLabel: {
    fontSize: '13px',
    color: '#64748b',
    fontWeight: '500'
  },
  statValue: {
    fontSize: '16px',
    fontWeight: '700',
    color: '#1e293b'
  },
  submitBtn: {
    width: '100%',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    border: 'none',
    padding: '14px 20px',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.3s'
  },
  questionContainer: {
    background: 'white',
    borderRadius: '16px',
    padding: '32px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
    border: '1px solid #e2e8f0',
    minHeight: '500px',
    display: 'flex',
    flexDirection: 'column'
  },
  qHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: '16px',
    borderBottom: '2px solid #e2e8f0',
    marginBottom: '24px'
  },
  qNumber: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#667eea'
  },
  qMarks: {
    background: '#dcfce7',
    color: '#166534',
    padding: '6px 12px',
    borderRadius: '6px',
    fontWeight: '600',
    fontSize: '14px'
  },
  qText: {
    fontSize: '18px',
    color: '#1e293b',
    lineHeight: '1.8',
    marginBottom: '28px',
    fontWeight: '500'
  },
  mcqOptions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
    marginBottom: '32px'
  },
  optionLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    padding: '16px 20px',
    border: '2px solid #e2e8f0',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.2s',
    background: 'white'
  },
  optionSelected: {
    borderColor: '#667eea',
    background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)'
  },
  optionRadio: {
    width: '20px',
    height: '20px',
    cursor: 'pointer'
  },
  optionLetter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '36px',
    height: '36px',
    background: '#f1f5f9',
    borderRadius: '8px',
    fontWeight: '700',
    color: '#667eea',
    flexShrink: 0
  },
  optionText: {
    flex: 1,
    fontSize: '16px',
    color: '#334155',
    lineHeight: '1.6'
  },
  shortAnswer: {
    marginBottom: '32px'
  },
  textarea: {
    width: '100%',
    padding: '16px',
    border: '2px solid #e2e8f0',
    borderRadius: '12px',
    fontSize: '16px',
    fontFamily: 'inherit',
    lineHeight: '1.6',
    resize: 'vertical',
    transition: 'all 0.3s'
  },
  charCount: {
    textAlign: 'right',
    fontSize: '13px',
    color: '#94a3b8',
    marginTop: '8px'
  },
  controls: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 'auto',
    gap: '16px'
  },
  btnSecondary: {
    padding: '12px 28px',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.3s',
    background: 'white',
    color: '#64748b',
    border: '2px solid #e2e8f0'
  },
  btnPrimary: {
    padding: '12px 28px',
    borderRadius: '10px',
    fontSize: '15px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.3s',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    border: 'none'
  },
  btnDisabled: {
    opacity: 0.4,
    cursor: 'not-allowed'
  },
  savedIndicator: {
    color: '#10b981',
    fontSize: '14px',
    fontWeight: '600',
    display: 'flex',
    alignItems: 'center',
    gap: '6px'
  }
};

export default StudentPortal;
