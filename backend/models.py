"""
Database models for storing exam sessions, violations, exams, and student answers
"""

from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import json

db = SQLAlchemy()


class ExamSession(db.Model):
    """Stores information about each exam session"""
    __tablename__ = 'exam_sessions'
    
    id = db.Column(db.Integer, primary_key=True)
    student_name = db.Column(db.String(100), nullable=False)
    student_id = db.Column(db.String(50), nullable=False)
    exam_name = db.Column(db.String(200), nullable=False)
    start_time = db.Column(db.DateTime, default=datetime.utcnow)
    end_time = db.Column(db.DateTime)
    status = db.Column(db.String(20), default='in_progress')  # in_progress, completed, auto_terminated
    suspicion_score = db.Column(db.Float, default=0.0)
    termination_reason = db.Column(db.String(500))  # NEW: For auto-termination
    
    # Relationships
    violations = db.relationship('Violation', backref='session', lazy=True, cascade='all, delete-orphan')
    answers = db.relationship('StudentAnswer', backref='session', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'student_name': self.student_name,
            'student_id': self.student_id,
            'exam_name': self.exam_name,
            'start_time': self.start_time.isoformat() if self.start_time else None,
            'end_time': self.end_time.isoformat() if self.end_time else None,
            'status': self.status,
            'suspicion_score': self.suspicion_score,
            'termination_reason': self.termination_reason,
            'violation_count': len(self.violations)
        }


class Violation(db.Model):
    """Stores individual violations during an exam"""
    __tablename__ = 'violations'
    
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('exam_sessions.id'), nullable=False)
    violation_type = db.Column(db.String(50), nullable=False)
    severity = db.Column(db.String(20), nullable=False)  # low, medium, high, critical
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)
    details = db.Column(db.JSON)
    snapshot_path = db.Column(db.String(500))
    
    def to_dict(self):
        return {
            'id': self.id,
            'session_id': self.session_id,
            'violation_type': self.violation_type,
            'severity': self.severity,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None,
            'details': self.details
        }


# ============================================================================
# NEW MODELS FOR EXAM CREATION AND STUDENT ANSWERS
# ============================================================================

class Exam(db.Model):
    """Stores exam templates created by examiners"""
    __tablename__ = 'exams'
    
    id = db.Column(db.Integer, primary_key=True)
    exam_name = db.Column(db.String(200), nullable=False)
    exam_code = db.Column(db.String(50), unique=True, nullable=False)
    duration = db.Column(db.Integer, nullable=False)  # in minutes
    total_marks = db.Column(db.Integer, nullable=False)
    instructions = db.Column(db.Text)
    questions = db.Column(db.Text, nullable=False)  # JSON string of questions
    created_date = db.Column(db.DateTime, default=datetime.utcnow)
    is_active = db.Column(db.Boolean, default=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'exam_name': self.exam_name,
            'exam_code': self.exam_code,
            'duration': self.duration,
            'total_marks': self.total_marks,
            'instructions': self.instructions,
            'questions': json.loads(self.questions) if self.questions else [],
            'created_date': self.created_date.isoformat() if self.created_date else None,
            'is_active': self.is_active
        }


class StudentAnswer(db.Model):
    """Stores student answers for each question"""
    __tablename__ = 'student_answers'
    
    id = db.Column(db.Integer, primary_key=True)
    session_id = db.Column(db.Integer, db.ForeignKey('exam_sessions.id'), nullable=False)
    question_id = db.Column(db.Integer, nullable=False)
    answer = db.Column(db.Text, nullable=False)
    is_correct = db.Column(db.Boolean)  # For auto-graded MCQs, None for manual grading
    marks_obtained = db.Column(db.Integer, default=0)
    answered_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'session_id': self.session_id,
            'question_id': self.question_id,
            'answer': self.answer,
            'is_correct': self.is_correct,
            'marks_obtained': self.marks_obtained,
            'answered_at': self.answered_at.isoformat() if self.answered_at else None
        }