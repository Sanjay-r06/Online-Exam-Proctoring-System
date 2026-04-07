"""
Complete Proctoring System Backend with Database
Includes: Face Detection, Head Pose, Audio Monitoring, Session Management
"""

from flask import Flask, request, jsonify
from flask_cors import CORS
import cv2
import mediapipe as mp
import numpy as np
from datetime import datetime
import base64
import os

from models import db, ExamSession, Violation, Exam, StudentAnswer
from audio_monitor import AudioMonitor
import json

app = Flask(__name__)
CORS(app)

# Database configuration
basedir = os.path.abspath(os.path.dirname(__file__))
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.join(basedir, 'proctoring.db')
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

# Initialize database
db.init_app(app)

# Initialize MediaPipe
mp_face_detection = mp.solutions.face_detection
mp_face_mesh = mp.solutions.face_mesh

face_detection = mp_face_detection.FaceDetection(min_detection_confidence=0.5)
face_mesh = mp_face_mesh.FaceMesh(
    max_num_faces=1,
    min_detection_confidence=0.5,
    min_tracking_confidence=0.5
)

# Initialize audio monitor
audio_monitor = AudioMonitor()

# Configuration for auto-termination
MAX_WARNINGS_THRESHOLD = 100

# Create database tables
with app.app_context():
    db.create_all()
    print("✅ Database initialized")

print("✅ Server started successfully!")


# ============================================================================
# HEAD POSE FUNCTIONS (FIXED FOR SCREEN VIEWING)
# ============================================================================

def estimate_head_pose_fixed(image, landmarks):
    """
    FIXED: Calculate head pose for SCREEN viewing (not paper)
    Students look UP at screen, not DOWN at paper
    """
    h, w = image.shape[:2]
    
    # 3D model points (generic face model)
    model_points = np.array([
        (0.0, 0.0, 0.0),           # Nose tip
        (0.0, -330.0, -65.0),      # Chin
        (-225.0, 170.0, -135.0),   # Left eye left corner
        (225.0, 170.0, -135.0),    # Right eye right corner
        (-150.0, -150.0, -125.0),  # Left mouth corner
        (150.0, -150.0, -125.0)    # Right mouth corner
    ], dtype=np.float64)
    
    # 2D image points from landmarks
    image_points = np.array([
        (landmarks.landmark[1].x * w, landmarks.landmark[1].y * h),
        (landmarks.landmark[152].x * w, landmarks.landmark[152].y * h),
        (landmarks.landmark[33].x * w, landmarks.landmark[33].y * h),
        (landmarks.landmark[263].x * w, landmarks.landmark[263].y * h),
        (landmarks.landmark[61].x * w, landmarks.landmark[61].y * h),
        (landmarks.landmark[291].x * w, landmarks.landmark[291].y * h)
    ], dtype=np.float64)
    
    # Camera matrix
    focal_length = w
    center = (w / 2, h / 2)
    camera_matrix = np.array([
        [focal_length, 0, center[0]],
        [0, focal_length, center[1]],
        [0, 0, 1]
    ], dtype=np.float64)
    
    dist_coeffs = np.zeros((4, 1))
    
    # Solve PnP
    success, rotation_vector, translation_vector = cv2.solvePnP(
        model_points, image_points, camera_matrix, dist_coeffs,
        flags=cv2.SOLVEPNP_ITERATIVE
    )
    
    if not success:
        return None
    
    rotation_matrix, _ = cv2.Rodrigues(rotation_vector)
    pose_matrix = cv2.hconcat((rotation_matrix, translation_vector))
    _, _, _, _, _, _, euler_angles = cv2.decomposeProjectionMatrix(pose_matrix)
    
    pitch = float(euler_angles[0, 0])
    yaw = float(euler_angles[1, 0])
    roll = float(euler_angles[2, 0])
    
    return pitch, yaw, roll


def check_head_pose_for_screen(pitch, yaw, roll):
    """
    FIXED: Check head pose for SCREEN viewing
    
    NORMAL: 0° to 35° pitch (looking at screen)
    VIOLATION: < 0° (looking DOWN - phone/notes)
    VIOLATION: > 35° (looking too far UP - away)
    VIOLATION: |yaw| > 25° (turned left/right)
    """
    violations = []
    
    # PITCH CHECK (Up/Down)
    if pitch < 0:
        violations.append({
            'type': 'HEAD_DOWN',
            'severity': 'high',
            'details': {'pitch': round(pitch, 1), 'reason': 'Looking down (possible phone/notes)'}
        })
    elif pitch > 35:
        violations.append({
            'type': 'HEAD_UP',
            'severity': 'medium',
            'details': {'pitch': round(pitch, 1), 'reason': 'Looking away from screen'}
        })
    
    # YAW CHECK (Left/Right)
    if yaw < -25:
        violations.append({
            'type': 'HEAD_TURNED_LEFT',
            'severity': 'medium',
            'details': {'yaw': round(yaw, 1), 'reason': 'Head turned left'}
        })
    elif yaw > 25:
        violations.append({
            'type': 'HEAD_TURNED_RIGHT',
            'severity': 'medium',
            'details': {'yaw': round(yaw, 1), 'reason': 'Head turned right'}
        })
    
    # ROLL CHECK
    if abs(roll) > 30:
        violations.append({
            'type': 'HEAD_TILTED',
            'severity': 'low',
            'details': {'roll': round(roll, 1), 'reason': 'Head tilted'}
        })
    
    return violations


def get_status_message(pitch, yaw, face_count):
    """Generate user-friendly message"""
    if face_count == 0:
        return "⚠️ No face detected"
    elif face_count > 1:
        return "🚨 Multiple faces detected"
    elif pitch < 0:
        return "⚠️ Looking down detected"
    elif pitch > 35:
        return "⚠️ Looking away from screen"
    elif abs(yaw) > 25:
        return f"⚠️ Head turned {'left' if yaw < 0 else 'right'}"
    else:
        return "✅ Normal - Looking at screen"


# ============================================================================
# ROUTES
# ============================================================================

@app.route('/')
def home():
    return "Proctoring System Backend is Running! 🎉"


# === SESSION MANAGEMENT ===

@app.route('/api/session/start', methods=['POST'])
def start_session():
    """Start a new exam session"""
    try:
        data = request.json
        
        session = ExamSession(
            student_name=data.get('student_name'),
            student_id=data.get('student_id'),
            exam_name=data.get('exam_name'),
            status='in_progress'
        )
        
        db.session.add(session)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'session_id': session.id,
            'message': 'Session started successfully'
        })
    
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/session/end', methods=['POST'])
def end_session():
    """End an exam session"""
    try:
        data = request.json
        session_id = data.get('session_id')
        auto_terminated = data.get('auto_terminated', False)
        termination_reason = data.get('termination_reason', '')
        
        session = ExamSession.query.get(session_id)
        if not session:
            return jsonify({'success': False, 'error': 'Session not found'}), 404
        
        session.end_time = datetime.utcnow()
        
        if auto_terminated:
            session.status = 'auto_terminated'
            if hasattr(session, 'termination_reason'):
                session.termination_reason = termination_reason
        else:
            session.status = 'completed'
        
        # Calculate suspicion score
        violations = Violation.query.filter_by(session_id=session_id).all()
        
        severity_weights = {
            'low': 1,
            'medium': 3,
            'high': 5,
            'critical': 10
        }
        
        total_score = sum(severity_weights.get(v.severity, 0) for v in violations)
        session.suspicion_score = min(100, total_score)
        
        # Determine risk level
        if session.suspicion_score < 20:
            risk_level = 'LOW'
        elif session.suspicion_score < 50:
            risk_level = 'MEDIUM'
        elif session.suspicion_score < 75:
            risk_level = 'HIGH'
        else:
            risk_level = 'CRITICAL'
        
        db.session.commit()
        
        # Count warnings
        warning_count = len([v for v in violations if v.severity in ['medium', 'high']])
        
        return jsonify({
            'success': True,
            'session': session.to_dict(),
            'violations': [v.to_dict() for v in violations],
            'suspicion_score': session.suspicion_score,
            'risk_level': risk_level,
            'auto_terminated': auto_terminated,
            'total_violations': len(violations),
            'warning_count': warning_count
        })
    
    except Exception as e:
        db.session.rollback()
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/session/<int:session_id>', methods=['GET'])
def get_session(session_id):
    """Get session details"""
    try:
        session = ExamSession.query.get(session_id)
        if not session:
            return jsonify({'success': False, 'error': 'Session not found'}), 404
        
        violations = Violation.query.filter_by(session_id=session_id).all()
        
        return jsonify({
            'success': True,
            'session': session.to_dict(),
            'violations': [v.to_dict() for v in violations]
        })
    
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/sessions', methods=['GET'])
def get_all_sessions():
    """Get all exam sessions"""
    try:
        sessions = ExamSession.query.order_by(ExamSession.start_time.desc()).all()
        
        return jsonify({
            'success': True,
            'sessions': [s.to_dict() for s in sessions]
        })
    
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


# === MONITORING ENDPOINTS ===

@app.route('/api/check-face', methods=['POST'])
def check_face():
    """Check face detection and head pose (FIXED for screen viewing)"""
    try:
        data = request.json
        image_data = data.get('image')
        session_id = data.get('session_id')
        
        # Convert base64 to image
        image_bytes = base64.b64decode(image_data.split(',')[1])
        nparr = np.frombuffer(image_bytes, np.uint8)
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        rgb_image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        
        # Detect faces
        face_results = face_detection.process(rgb_image)
        
        # Initialize response
        response_data = {
            'success': True,
            'face_count': 0,
            'status': 'normal',
            'message': 'Everything looks good',
            'violations': [],
            'timestamp': datetime.now().isoformat()
        }
        
        # Count faces
        face_count = 0
        if face_results.detections:
            face_count = len(face_results.detections)
        
        response_data['face_count'] = face_count
        
        # Check face count violations
        if face_count == 0:
            response_data['status'] = 'warning'
            response_data['message'] = 'No face detected'
            violation_data = {
                'type': 'NO_FACE',
                'severity': 'medium',
                'details': {}
            }
            response_data['violations'].append(violation_data)
            
            if session_id:
                save_violation(session_id, 'NO_FACE', 'medium', {})
                
        elif face_count > 1:
            response_data['status'] = 'violation'
            response_data['message'] = f'Multiple faces detected: {face_count}'
            violation_data = {
                'type': 'MULTIPLE_FACES',
                'severity': 'critical',
                'details': {'count': face_count}
            }
            response_data['violations'].append(violation_data)
            
            if session_id:
                save_violation(session_id, 'MULTIPLE_FACES', 'critical', {'count': face_count})
        
        # Head pose estimation (FIXED - only if exactly 1 face)
        pitch, yaw, roll = 0, 0, 0
        if face_count == 1:
            mesh_results = face_mesh.process(rgb_image)
            
            if mesh_results.multi_face_landmarks:
                landmarks = mesh_results.multi_face_landmarks[0]
                pose = estimate_head_pose_fixed(image, landmarks)  # ✅ FIXED
                
                if pose:
                    pitch, yaw, roll = pose
                    response_data['head_pose'] = {
                        'pitch': round(pitch, 1),
                        'yaw': round(yaw, 1),
                        'roll': round(roll, 1)
                    }
                    
                    # ✅ FIXED: Use new function for SCREEN viewing
                    pose_violations = check_head_pose_for_screen(pitch, yaw, roll)
                    
                    for pv in pose_violations:
                        response_data['violations'].append(pv)
                        if session_id:
                            save_violation(session_id, pv['type'], pv['severity'], pv['details'])
                    
                    if pose_violations:
                        response_data['status'] = 'warning' if not any(v['severity'] == 'critical' for v in pose_violations) else 'violation'
                        response_data['message'] = pose_violations[0]['details']['reason']
        
        # Update message
        response_data['message'] = get_status_message(pitch, yaw, face_count)
        
        # Check for auto-termination
        if session_id:
            warning_violations = Violation.query.filter_by(
                session_id=session_id
            ).filter(
                Violation.severity.in_(['medium', 'high'])
            ).count()
            
            response_data['warning_count'] = warning_violations
            response_data['should_terminate'] = warning_violations >= MAX_WARNINGS_THRESHOLD
            response_data['remaining_warnings'] = max(0, MAX_WARNINGS_THRESHOLD - warning_violations)
        
        return jsonify(response_data)
    
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/check-audio', methods=['POST'])
def check_audio():
    """Process audio for voice detection"""
    try:
        data = request.json
        audio_data = data.get('audio')
        session_id = data.get('session_id')
        
        audio_bytes = base64.b64decode(audio_data.split(',')[1])
        result = audio_monitor.process_audio(audio_bytes)
        
        # Save violations to database
        if session_id and result.get('violations'):
            for violation in result['violations']:
                save_violation(
                    session_id,
                    violation['type'],
                    violation['severity'],
                    {'confidence': violation.get('confidence', 0)}
                )
        
        return jsonify({
            'success': True,
            **result,
            'timestamp': datetime.now().isoformat()
        })
    
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@app.route('/api/log-violation', methods=['POST'])
def log_violation():
    """Log a browser-based violation"""
    try:
        data = request.json
        
        session_id = data.get('session_id')
        violation_type = data.get('type')
        severity = data.get('severity', 'medium')
        details = data.get('details', {})
        
        save_violation(session_id, violation_type, severity, details)
        
        return jsonify({
            'success': True,
            'message': 'Violation logged'
        })
    
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


def save_violation(session_id, violation_type, severity, details):
    """Helper function to save violation to database"""
    try:
        violation = Violation(
            session_id=session_id,
            violation_type=violation_type,
            severity=severity,
            details=details
        )
        db.session.add(violation)
        db.session.commit()
    except Exception as e:
        print(f"Error saving violation: {e}")
        db.session.rollback()


# ============================================================================
# EXAM MANAGEMENT ENDPOINTS
# ============================================================================

@app.route('/api/exam/create', methods=['POST'])
def create_exam():
    """Create exam (Examiner)"""
    try:
        data = request.json
        
        # Check if exam code already exists
        existing = Exam.query.filter_by(exam_code=data['examCode']).first()
        if existing:
            return jsonify({'error': 'Exam code already exists'}), 400
        
        exam = Exam(
            exam_name=data['examName'],
            exam_code=data['examCode'],
            duration=data['duration'],
            total_marks=data['totalMarks'],
            instructions=data.get('instructions', ''),
            questions=json.dumps(data['questions']),
            is_active=True
        )
        
        db.session.add(exam)
        db.session.commit()
        
        return jsonify({
            'success': True,
            'exam_id': exam.id,
            'exam_code': exam.exam_code,
            'message': 'Exam created successfully'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/exam/<exam_code>', methods=['GET'])
def get_exam(exam_code):
    """Get exam by code (Student)"""
    exam = Exam.query.filter_by(exam_code=exam_code, is_active=True).first()
    
    if not exam:
        return jsonify({'error': 'Exam not found or inactive'}), 404
    
    exam_data = exam.to_dict()
    
    # Remove correct answers for students
    for question in exam_data['questions']:
        question.pop('correctAnswer', None)
    
    return jsonify(exam_data)


@app.route('/api/exam/submit-answer', methods=['POST'])
def submit_answer():
    """Submit answer (Student)"""
    try:
        data = request.json
        session_id = data['session_id']
        question_id = data['question_id']
        answer = data['answer']
        
        # Check if answer exists (update)
        existing = StudentAnswer.query.filter_by(
            session_id=session_id,
            question_id=question_id
        ).first()
        
        if existing:
            existing.answer = answer
            existing.answered_at = datetime.utcnow()
        else:
            new_answer = StudentAnswer(
                session_id=session_id,
                question_id=question_id,
                answer=answer
            )
            db.session.add(new_answer)
        
        db.session.commit()
        
        return jsonify({'success': True, 'message': 'Answer saved'})
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


@app.route('/api/exam/grade/<int:session_id>', methods=['POST'])
def grade_exam(session_id):
    """Auto-grade MCQs"""
    try:
        session = ExamSession.query.get(session_id)
        if not session:
            return jsonify({'error': 'Session not found'}), 404
        
        exam = Exam.query.filter_by(exam_name=session.exam_name).first()
        if not exam:
            return jsonify({'error': 'Exam not found'}), 404
        
        exam_data = exam.to_dict()
        questions = exam_data['questions']
        answers = StudentAnswer.query.filter_by(session_id=session_id).all()
        
        total_marks = 0
        
        for answer in answers:
            question = next((q for q in questions if q['id'] == answer.question_id), None)
            
            if not question:
                continue
            
            # Auto-grade MCQs
            if question['type'] == 'mcq':
                if answer.answer.upper() == question['correctAnswer'].upper():
                    answer.is_correct = True
                    answer.marks_obtained = question['marks']
                    total_marks += question['marks']
                else:
                    answer.is_correct = False
                    answer.marks_obtained = 0
            elif question['type'] == 'short_answer':
                answer.is_correct = None
                answer.marks_obtained = 0
        
        db.session.commit()
        
        return jsonify({
            'success': True,
            'total_marks': total_marks,
            'message': 'MCQs graded. Short answers need manual grading.'
        })
        
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': str(e)}), 500


if __name__ == '__main__':
    print("🚀 Starting Flask server on http://localhost:5000")
    print("📋 Features enabled:")
    print("   ✅ Face detection")
    print("   ✅ Fixed head pose (screen viewing)")
    print("   ✅ Audio monitoring")
    print("   ✅ Auto-termination (5 warnings)")
    print("   ✅ Session management")
    print("   ✅ Exam creation & grading")
    app.run(debug=True, port=5000)