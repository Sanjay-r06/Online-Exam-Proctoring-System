import React, { useState } from 'react';
import axios from 'axios';

const ExaminerPortal = () => {
  const [examDetails, setExamDetails] = useState({
    examName: '',
    examCode: '',
    duration: 60,
    totalMarks: 100,
    instructions: ''
  });

  const [questions, setQuestions] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState({
    type: 'mcq',
    questionText: '',
    marks: 1,
    options: ['', '', '', ''],
    correctAnswer: '',
  });

  // Add question to list
  const handleAddQuestion = () => {
    if (!currentQuestion.questionText.trim()) {
      alert('Please enter a question!');
      return;
    }

    // Validation for MCQ
    if (currentQuestion.type === 'mcq') {
      const filledOptions = currentQuestion.options.filter(opt => opt.trim() !== '');
      if (filledOptions.length < 2) {
        alert('Please provide at least 2 options for MCQ!');
        return;
      }
      if (!currentQuestion.correctAnswer) {
        alert('Please select the correct answer!');
        return;
      }
    }

    const newQuestion = {
      id: questions.length + 1,
      ...currentQuestion,
      options: currentQuestion.type === 'mcq' 
        ? currentQuestion.options.filter(opt => opt.trim() !== '')
        : []
    };

    setQuestions([...questions, newQuestion]);

    // Reset form
    setCurrentQuestion({
      type: 'mcq',
      questionText: '',
      marks: 1,
      options: ['', '', '', ''],
      correctAnswer: ''
    });

    alert('✅ Question added successfully!');
  };

  // Remove question
  const handleRemoveQuestion = (id) => {
    const confirmDelete = window.confirm('Are you sure you want to remove this question?');
    if (confirmDelete) {
      setQuestions(questions.filter(q => q.id !== id));
    }
  };

  // Update option for MCQ
  const handleOptionChange = (index, value) => {
    const newOptions = [...currentQuestion.options];
    newOptions[index] = value;
    setCurrentQuestion({ ...currentQuestion, options: newOptions });
  };

  // Save exam to backend
  const handleSaveExam = async () => {
    if (!examDetails.examName || !examDetails.examCode) {
      alert('❌ Please fill in exam name and code!');
      return;
    }

    if (questions.length === 0) {
      alert('❌ Please add at least one question!');
      return;
    }

    try {
      const response = await axios.post('http://localhost:5000/api/exam/create', {
        examName: examDetails.examName,
        examCode: examDetails.examCode.toUpperCase(),
        duration: examDetails.duration,
        totalMarks: examDetails.totalMarks,
        instructions: examDetails.instructions,
        questions: questions
      });

      alert(`✅ Exam created successfully!\n\nExam Code: ${examDetails.examCode.toUpperCase()}\n\nShare this code with students.`);
      
      // Reset form
      setExamDetails({
        examName: '',
        examCode: '',
        duration: 60,
        totalMarks: 100,
        instructions: ''
      });
      setQuestions([]);

    } catch (error) {
      console.error('Error creating exam:', error);
      const errorMsg = error.response?.data?.error || error.message;
      alert(`❌ Error creating exam:\n${errorMsg}`);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>📝 Examiner Portal</h1>
        <p style={styles.subtitle}>Create and manage online examinations</p>
      </div>

      <div style={styles.content}>
        {/* Exam Details Section */}
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Exam Details</h2>
          
          <div style={styles.formGrid}>
            <div style={styles.formGroup}>
              <label style={styles.label}>Exam Name *</label>
              <input
                type="text"
                value={examDetails.examName}
                onChange={(e) => setExamDetails({...examDetails, examName: e.target.value})}
                placeholder="e.g., Data Structures Mid-Term"
                style={styles.input}
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Exam Code *</label>
              <input
                type="text"
                value={examDetails.examCode}
                onChange={(e) => setExamDetails({...examDetails, examCode: e.target.value.toUpperCase()})}
                placeholder="e.g., DS-MT-2024"
                style={{...styles.input, textTransform: 'uppercase', fontWeight: '600'}}
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Duration (minutes) *</label>
              <input
                type="number"
                value={examDetails.duration}
                onChange={(e) => setExamDetails({...examDetails, duration: parseInt(e.target.value) || 1})}
                min="1"
                max="300"
                style={styles.input}
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Total Marks *</label>
              <input
                type="number"
                value={examDetails.totalMarks}
                onChange={(e) => setExamDetails({...examDetails, totalMarks: parseInt(e.target.value) || 1})}
                min="1"
                style={styles.input}
              />
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Instructions</label>
            <textarea
              value={examDetails.instructions}
              onChange={(e) => setExamDetails({...examDetails, instructions: e.target.value})}
              placeholder="Enter exam instructions for students..."
              rows="4"
              style={{...styles.input, resize: 'vertical'}}
            />
          </div>
        </div>

        {/* Question Builder Section */}
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Add Questions</h2>

          <div style={styles.typeSelector}>
            <label style={{
              ...styles.typeOption,
              background: currentQuestion.type === 'mcq' ? '#e0e7ff' : 'white',
              borderColor: currentQuestion.type === 'mcq' ? '#667eea' : '#e2e8f0'
            }}>
              <input
                type="radio"
                value="mcq"
                checked={currentQuestion.type === 'mcq'}
                onChange={(e) => setCurrentQuestion({...currentQuestion, type: e.target.value, correctAnswer: '', options: ['', '', '', '']})}
              />
              <span>Multiple Choice (MCQ)</span>
            </label>
            <label style={{
              ...styles.typeOption,
              background: currentQuestion.type === 'short_answer' ? '#e0e7ff' : 'white',
              borderColor: currentQuestion.type === 'short_answer' ? '#667eea' : '#e2e8f0'
            }}>
              <input
                type="radio"
                value="short_answer"
                checked={currentQuestion.type === 'short_answer'}
                onChange={(e) => setCurrentQuestion({...currentQuestion, type: e.target.value, correctAnswer: ''})}
              />
              <span>Short Answer</span>
            </label>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Question Text *</label>
            <textarea
              value={currentQuestion.questionText}
              onChange={(e) => setCurrentQuestion({...currentQuestion, questionText: e.target.value})}
              placeholder="Enter your question here..."
              rows="3"
              style={{...styles.input, resize: 'vertical'}}
            />
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Marks</label>
            <input
              type="number"
              value={currentQuestion.marks}
              onChange={(e) => setCurrentQuestion({...currentQuestion, marks: parseInt(e.target.value) || 1})}
              min="1"
              max="100"
              style={{...styles.input, width: '150px'}}
            />
          </div>

          {/* MCQ Options */}
          {currentQuestion.type === 'mcq' && (
            <div style={styles.mcqOptions}>
              <label style={styles.label}>Options *</label>
              {currentQuestion.options.map((option, index) => (
                <div key={index} style={styles.optionInput}>
                  <span style={styles.optionLabel}>{String.fromCharCode(65 + index)}.</span>
                  <input
                    type="text"
                    value={option}
                    onChange={(e) => handleOptionChange(index, e.target.value)}
                    placeholder={`Option ${String.fromCharCode(65 + index)}`}
                    style={{...styles.input, flex: 1}}
                  />
                </div>
              ))}

              <div style={styles.formGroup}>
                <label style={styles.label}>Correct Answer *</label>
                <select
                  value={currentQuestion.correctAnswer}
                  onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                  style={styles.input}
                >
                  <option value="">Select correct answer...</option>
                  {currentQuestion.options.map((opt, index) => 
                    opt.trim() && (
                      <option key={index} value={String.fromCharCode(65 + index)}>
                        {String.fromCharCode(65 + index)} - {opt.substring(0, 50)}{opt.length > 50 ? '...' : ''}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>
          )}

          {/* Short Answer */}
          {currentQuestion.type === 'short_answer' && (
            <div style={styles.formGroup}>
              <label style={styles.label}>Model Answer (Optional - for reference)</label>
              <textarea
                value={currentQuestion.correctAnswer}
                onChange={(e) => setCurrentQuestion({...currentQuestion, correctAnswer: e.target.value})}
                placeholder="Enter model answer or keywords..."
                rows="3"
                style={{...styles.input, resize: 'vertical'}}
              />
            </div>
          )}

          <button style={styles.btnAdd} onClick={handleAddQuestion}>
            ➕ Add Question
          </button>
        </div>

        {/* Questions List */}
        {questions.length > 0 && (
          <div style={styles.section}>
            <h2 style={styles.sectionTitle}>Questions Added ({questions.length})</h2>
            
            <div style={styles.questionsContainer}>
              {questions.map((q, index) => (
                <div key={q.id} style={styles.questionCard}>
                  <div style={styles.questionHeader}>
                    <span style={styles.qNumber}>Q{index + 1}</span>
                    <span style={{
                      ...styles.badge,
                      background: q.type === 'mcq' ? '#dbeafe' : '#fef3c7',
                      color: q.type === 'mcq' ? '#1e40af' : '#92400e'
                    }}>
                      {q.type === 'mcq' ? 'MCQ' : 'Short Answer'}
                    </span>
                    <span style={{...styles.badge, background: '#dcfce7', color: '#166534'}}>
                      {q.marks} marks
                    </span>
                    <button 
                      style={styles.btnRemove}
                      onClick={() => handleRemoveQuestion(q.id)}
                    >
                      🗑️
                    </button>
                  </div>

                  <p style={styles.questionText}>{q.questionText}</p>

                  {q.type === 'mcq' && (
                    <div style={styles.optionsList}>
                      {q.options.map((opt, idx) => (
                        <div 
                          key={idx} 
                          style={{
                            ...styles.optionItem,
                            background: q.correctAnswer === String.fromCharCode(65 + idx) ? '#dcfce7' : 'white',
                            borderColor: q.correctAnswer === String.fromCharCode(65 + idx) ? '#22c55e' : '#e2e8f0'
                          }}
                        >
                          <strong>{String.fromCharCode(65 + idx)}.</strong> {opt}
                          {q.correctAnswer === String.fromCharCode(65 + idx) && ' ✓'}
                        </div>
                      ))}
                    </div>
                  )}

                  {q.type === 'short_answer' && q.correctAnswer && (
                    <div style={styles.modelAnswer}>
                      <strong>Model Answer:</strong> {q.correctAnswer}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={styles.summary}>
              <div style={styles.summaryItem}>
                <span>Total Questions:</span>
                <strong>{questions.length}</strong>
              </div>
              <div style={styles.summaryItem}>
                <span>Total Marks:</span>
                <strong>{questions.reduce((sum, q) => sum + q.marks, 0)}</strong>
              </div>
              <div style={styles.summaryItem}>
                <span>Duration:</span>
                <strong>{examDetails.duration} min</strong>
              </div>
              <div style={styles.summaryItem}>
                <span>MCQs:</span>
                <strong>{questions.filter(q => q.type === 'mcq').length}</strong>
              </div>
              <div style={styles.summaryItem}>
                <span>Short Answers:</span>
                <strong>{questions.filter(q => q.type === 'short_answer').length}</strong>
              </div>
            </div>

            <button style={styles.btnSave} onClick={handleSaveExam}>
              💾 Save Exam
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// Inline Styles
const styles = {
  container: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    padding: '40px 20px'
  },
  header: {
    textAlign: 'center',
    color: 'white',
    marginBottom: '40px'
  },
  title: {
    fontSize: '36px',
    margin: '0 0 10px 0',
    fontWeight: '700'
  },
  subtitle: {
    fontSize: '18px',
    opacity: '0.9',
    margin: 0
  },
  content: {
    maxWidth: '1200px',
    margin: '0 auto',
    display: 'flex',
    flexDirection: 'column',
    gap: '30px'
  },
  section: {
    background: 'white',
    borderRadius: '16px',
    padding: '30px',
    boxShadow: '0 10px 40px rgba(0,0,0,0.1)'
  },
  sectionTitle: {
    fontSize: '24px',
    color: '#2d3748',
    marginBottom: '24px',
    fontWeight: '600'
  },
  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '20px',
    marginBottom: '20px'
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px'
  },
  label: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#4a5568'
  },
  input: {
    padding: '12px 16px',
    border: '2px solid #e2e8f0',
    borderRadius: '8px',
    fontSize: '15px',
    fontFamily: 'inherit',
    transition: 'border-color 0.3s'
  },
  typeSelector: {
    display: 'flex',
    gap: '16px',
    marginBottom: '24px'
  },
  typeOption: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '16px 20px',
    border: '2px solid #e2e8f0',
    borderRadius: '10px',
    cursor: 'pointer',
    transition: 'all 0.3s'
  },
  mcqOptions: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px'
  },
  optionInput: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px'
  },
  optionLabel: {
    fontWeight: '700',
    color: '#667eea',
    fontSize: '16px',
    minWidth: '30px'
  },
  btnAdd: {
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: 'white',
    border: 'none',
    padding: '14px 28px',
    borderRadius: '10px',
    fontSize: '16px',
    fontWeight: '600',
    cursor: 'pointer',
    marginTop: '16px',
    transition: 'transform 0.2s'
  },
  questionsContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    marginBottom: '30px'
  },
  questionCard: {
    border: '2px solid #e2e8f0',
    borderRadius: '12px',
    padding: '20px',
    background: '#f7fafc'
  },
  questionHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px'
  },
  qNumber: {
    background: '#667eea',
    color: 'white',
    padding: '6px 12px',
    borderRadius: '6px',
    fontWeight: '700',
    fontSize: '14px'
  },
  badge: {
    padding: '6px 12px',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '600',
    textTransform: 'uppercase'
  },
  btnRemove: {
    marginLeft: 'auto',
    background: '#fee2e2',
    border: 'none',
    padding: '8px 12px',
    borderRadius: '6px',
    cursor: 'pointer',
    fontSize: '16px'
  },
  questionText: {
    fontSize: '16px',
    color: '#1e293b',
    lineHeight: '1.6',
    marginBottom: '16px',
    fontWeight: '500'
  },
  optionsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px'
  },
  optionItem: {
    padding: '12px 16px',
    border: '2px solid #e2e8f0',
    borderRadius: '8px',
    fontSize: '14px',
    color: '#334155'
  },
  modelAnswer: {
    padding: '12px 16px',
    background: '#fef3c7',
    borderLeft: '4px solid #f59e0b',
    borderRadius: '6px',
    fontSize: '14px',
    color: '#92400e'
  },
  summary: {
    background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)',
    padding: '24px',
    borderRadius: '12px',
    display: 'grid',
    gridTemplateColumns: 'repeat(5, 1fr)',
    gap: '20px',
    marginBottom: '24px'
  },
  summaryItem: {
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    fontSize: '13px',
    color: '#64748b'
  },
  btnSave: {
    width: '100%',
    background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
    color: 'white',
    border: 'none',
    padding: '18px 32px',
    borderRadius: '12px',
    fontSize: '18px',
    fontWeight: '700',
    cursor: 'pointer',
    transition: 'transform 0.3s'
  }
};

export default ExaminerPortal;
