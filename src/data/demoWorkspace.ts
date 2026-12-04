import type { WorkspaceData } from '../types/study';

export function createDemoWorkspace(): WorkspaceData {
  const now = new Date();
  const iso = (daysOffset: number, hour = 10) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() + daysOffset);
    d.setUTCHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const dateOnly = (daysOffset: number) => iso(daysOffset).slice(0, 10);

  const uid = 'demo-student';

  return {
    profile: {
      uid,
      fullName: 'Maya Lin',
      email: 'maya.lin@university.edu',
      educationLevel: 'Undergraduate',
      institution: 'Northbridge Institute of Technology',
      department: 'Electrical Engineering & Computer Science',
      subjects: [
        'Analog Electronic Circuits',
        'Classical Mechanics',
        'Data Structures & Algorithms',
      ],
      learningGoals:
        'Master circuit analysis and power regulation ahead of finals and maintain an 85%+ quiz average.',
      preferredStudyDuration: 90,
      preferredLearningStyle: 'Step-by-Step Worked Examples',
      onboardingCompleted: true,
      studyStreak: 4,
      createdAt: iso(-14),
      updatedAt: iso(0),
    },
    subjects: [
      {
        id: 'sub-analog',
        userId: uid,
        subjectName: 'Analog Electronic Circuits',
        description:
          'Semiconductor diodes, rectifier topologies, Zener voltage regulation, and BJT biasing.',
        examDate: dateOnly(12),
        createdAt: iso(-14),
      },
      {
        id: 'sub-physics',
        userId: uid,
        subjectName: 'Classical Mechanics',
        description:
          'Newtonian dynamics, conservation laws, rotational kinematics, and harmonic oscillators.',
        examDate: dateOnly(19),
        createdAt: iso(-14),
      },
      {
        id: 'sub-dsa',
        userId: uid,
        subjectName: 'Data Structures & Algorithms',
        description:
          'Trees, graph traversal, dynamic programming, and amortized complexity.',
        examDate: dateOnly(25),
        createdAt: iso(-12),
      },
    ],
    materials: [
      {
        id: 'mat-diodes',
        userId: uid,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        title: 'Chapter 3: Semiconductor Diodes & Voltage Regulation',
        fileName: 'ch3_diodes_voltage_regulation.txt',
        fileType: 'text/plain',
        fileSize: 3420,
        processingStatus: 'ready',
        extractedText: `SEMICONDUCTOR DIODES AND VOLTAGE REGULATION LECTURE NOTES

1. PN Junction Diode Characteristics
A silicon PN junction diode exhibits exponential current-voltage behavior described by the Shockley diode equation:
I_D = I_S * (exp(V_D / (n * V_T)) - 1)
where V_T = kT/q is approximately 25.85 mV at room temperature (300 K) and n is the ideality factor (1 to 2).
In forward bias, a silicon diode requires approximately V_gamma = 0.7 V (0.3 V for germanium) to conduct significant current. In reverse bias, only a tiny reverse saturation current I_S flows until breakdown occurs.

2. Half-Wave and Full-Wave Rectifiers
Rectifier circuits convert alternating current (AC) into pulsating direct current (DC).
- Half-Wave Rectifier: Uses a single diode. Average DC output voltage V_dc = V_m / pi. Peak Inverse Voltage (PIV) = V_m.
- Full-Wave Bridge Rectifier: Uses four diodes. Average DC output voltage V_dc = 2 * V_m / pi. Ripple frequency is 2 * f_in. Adding a shunt capacitor filter reduces ripple voltage: V_ripple_pp = I_load / (2 * f * C).

3. Zener Diodes and Breakdown Region
Unlike standard rectifier diodes, a Zener diode is heavily doped to operate safely and reliably in the reverse breakdown region.
When reverse voltage reaches the Zener breakdown voltage V_Z, the voltage across the Zener remains nearly constant across a wide range of reverse currents (I_Zmin to I_Zmax).
Dynamic Zener resistance r_z = delta V_Z / delta I_Z determines how closely the Zener maintains V_Z under load changes.

4. Shunt Voltage Regulation Analysis
In a basic Zener shunt regulator:
A series resistor R_S connects the unregulated input V_in to the parallel combination of the Zener diode and load R_L.
Key circuit equations:
- Total input current: I_S = (V_in - V_Z) / R_S
- Kirchhoff's Current Law at output node: I_S = I_Z + I_L
- Load current: I_L = V_Z / R_L
- Safe regulation condition: I_Zmin <= I_Z <= I_Zmax
- Line regulation = delta V_out / delta V_in
- Load regulation = (V_no_load - V_full_load) / V_full_load * 100%
Common mistake: forgetting to verify worst-case minimum input voltage V_in_min with maximum load current I_L_max, which can push I_Z below I_Zmin and cause regulation dropout.`,
        summary:
          'Covers Shockley diode forward/reverse behavior, half-wave and bridge rectifier DC/ripple formulas, Zener reverse breakdown operation, and shunt voltage regulator KCL design constraints.',
        createdAt: iso(-6),
        updatedAt: iso(-6),
      },
      {
        id: 'mat-mechanics',
        userId: uid,
        subjectId: 'sub-physics',
        subjectName: 'Classical Mechanics',
        title: 'Work, Energy & Simple Harmonic Motion Summary',
        fileName: 'mechanics_energy_shm.txt',
        fileType: 'text/plain',
        fileSize: 2180,
        processingStatus: 'ready',
        extractedText: `WORK, ENERGY, AND SIMPLE HARMONIC MOTION

1. Work-Energy Theorem
The net work done on a particle equals the change in its kinetic energy: W_net = delta K = 1/2 m v_f^2 - 1/2 m v_i^2.
Conservative forces (gravity, ideal springs) store potential energy U such that F = -dU/dx and total mechanical energy E = K + U remains conserved when non-conservative work is zero.

2. Simple Harmonic Motion (SHM)
A mass-spring system obeys Hooke's Law F = -k x, yielding differential equation m (d^2x/dt^2) + k x = 0.
Angular frequency omega = sqrt(k / m), period T = 2 * pi * sqrt(m / k), and total energy E = 1/2 k A^2.`,
        summary:
          'Summarizes the work-energy theorem, conservative forces, potential energy conservation, and mass-spring simple harmonic motion.',
        createdAt: iso(-4),
        updatedAt: iso(-4),
      },
    ],
    notes: [
      {
        id: 'note-zener',
        userId: uid,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        sourceMaterialId: 'mat-diodes',
        title: 'Zener Diode & Shunt Voltage Regulation Guide',
        overview:
          'Zener diodes are specifically engineered to operate continuously in reverse breakdown so they can clamp an output node to a stable reference voltage despite input supply or load variations.',
        keyConcepts: [
          'Zener diodes operate in reverse breakdown between I_Zmin and I_Zmax.',
          'Series resistor R_S drops excess input voltage (V_in - V_Z) and limits diode current.',
          'Output node obeys KCL: I_S = I_Z + I_L at all times during regulation.',
        ],
        definitions: [
          {
            term: 'Zener Breakdown Voltage (V_Z)',
            definition:
              'The reverse voltage threshold at which a Zener diode maintains nearly constant terminal voltage.',
          },
          {
            term: 'Load Regulation',
            definition:
              'Percentage change in output voltage from no-load to full-load current conditions.',
          },
        ],
        formulas: [
          {
            name: 'Series Resistor Current',
            expression: 'I_S = (V_in - V_Z) / R_S',
            usage: 'Determines total current entering the Zener-load parallel node.',
          },
          {
            name: 'Node KCL Balance',
            expression: 'I_Z = I_S - (V_Z / R_L)',
            usage: 'Must remain >= I_Zmin at minimum V_in and maximum load.',
          },
        ],
        practicalExamples: [
          'Designing a 5.1V reference rail from an unregulated 9V–12V DC wall adapter.',
        ],
        importantPoints: [
          'Always test worst-case corner: V_in_min with R_L_min for dropout, and V_in_max with open load for max Zener power dissipation.',
        ],
        revisionSummary:
          'Verify R_S keeps I_Z above knee current at lowest V_in and max load, and below rated P_Zmax at highest V_in and no load.',
        createdAt: iso(-5),
        updatedAt: iso(-5),
      },
    ],
    quizzes: [
      {
        id: 'quiz-analog-1',
        userId: uid,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        title: 'Diodes, Rectifiers & Voltage Regulation',
        topic: 'Voltage regulation',
        difficulty: 'Medium',
        mode: 'exam',
        timeLimitMinutes: 15,
        questions: [
          {
            id: 'q1',
            type: 'multiple_choice',
            topic: 'Diode characteristics',
            question:
              'What is the approximate forward voltage drop across a conducting silicon PN junction diode?',
            options: ['0.2 V', '0.7 V', '1.8 V', '5.1 V'],
            correctIndex: 1,
            explanation:
              'Silicon PN diodes begin conducting significantly near 0.7 V forward bias.',
          },
          {
            id: 'q2',
            type: 'multiple_choice',
            topic: 'Rectifier circuits',
            question:
              'What is the ripple frequency of a full-wave bridge rectifier driven by a 60 Hz AC mains supply?',
            options: ['30 Hz', '60 Hz', '120 Hz', '240 Hz'],
            correctIndex: 2,
            explanation:
              'A full-wave rectifier inverts negative half-cycles, doubling the ripple frequency to 2 × 60 Hz = 120 Hz.',
          },
          {
            id: 'q3',
            type: 'multiple_choice',
            topic: 'Voltage regulation',
            question:
              'In a Zener shunt regulator, which corner condition risks regulation dropout (I_Z falling below I_Zmin)?',
            options: [
              'Maximum V_in and minimum load current',
              'Minimum V_in and maximum load current',
              'Maximum V_in and open load',
              'Nominal V_in and half load',
            ],
            correctIndex: 1,
            explanation:
              'Minimum V_in minimizes I_S while maximum load current steals the most current from the Zener, pushing I_Z toward dropout.',
          },
        ],
        createdAt: iso(-3),
      },
    ],
    quizAttempts: [
      {
        id: 'att-1',
        userId: uid,
        quizId: 'quiz-analog-1',
        quizTitle: 'Analog Circuits Foundation Check',
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        topic: 'Diode characteristics',
        score: 7,
        totalQuestions: 10,
        percentage: 70,
        answers: [],
        topicBreakdown: [
          { topic: 'Diode characteristics', correct: 4, total: 4, percentage: 100 },
          { topic: 'Rectifier circuits', correct: 2, total: 3, percentage: 67 },
          { topic: 'Voltage regulation', correct: 1, total: 3, percentage: 33 },
        ],
        completedAt: iso(-4, 15),
      },
      {
        id: 'att-2',
        userId: uid,
        quizId: 'quiz-analog-1',
        quizTitle: 'Zener & Power Supply Practice',
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        topic: 'Voltage regulation',
        score: 7,
        totalQuestions: 11,
        percentage: 64,
        answers: [],
        topicBreakdown: [
          { topic: 'Diode characteristics', correct: 3, total: 3, percentage: 100 },
          { topic: 'Rectifier circuits', correct: 2, total: 2, percentage: 100 },
          { topic: 'Zener diode', correct: 1, total: 3, percentage: 33 },
          { topic: 'Voltage regulation', correct: 1, total: 3, percentage: 33 },
        ],
        completedAt: iso(-2, 16),
      },
      {
        id: 'att-3',
        userId: uid,
        quizId: 'quiz-phys-1',
        quizTitle: 'Kinematics & Energy Quiz',
        subjectId: 'sub-physics',
        subjectName: 'Classical Mechanics',
        topic: 'Work-Energy Theorem',
        score: 8,
        totalQuestions: 10,
        percentage: 80,
        answers: [],
        topicBreakdown: [
          { topic: 'Work-Energy Theorem', correct: 5, total: 5, percentage: 100 },
          { topic: 'Simple Harmonic Motion', correct: 3, total: 5, percentage: 60 },
        ],
        completedAt: iso(-3, 14),
      },
      {
        id: 'att-4',
        userId: uid,
        quizId: 'quiz-phys-2',
        quizTitle: 'Oscillations & Conservation Review',
        subjectId: 'sub-physics',
        subjectName: 'Classical Mechanics',
        topic: 'Simple Harmonic Motion',
        score: 9,
        totalQuestions: 10,
        percentage: 90,
        answers: [],
        topicBreakdown: [
          { topic: 'Work-Energy Theorem', correct: 5, total: 5, percentage: 100 },
          { topic: 'Simple Harmonic Motion', correct: 4, total: 5, percentage: 80 },
        ],
        completedAt: iso(-1, 14),
      },
    ],
    flashcards: [
      {
        id: 'fc-1',
        userId: uid,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        topic: 'Voltage regulation',
        question: 'Write the KCL equation linking series current I_S, Zener current I_Z, and load current I_L.',
        answer: 'I_S = I_Z + I_L, where I_S = (V_in - V_Z) / R_S and I_L = V_Z / R_L.',
        masteryStatus: 'needs_revision',
        repetitions: 0,
        intervalDays: 1,
        nextReviewAt: iso(0),
        createdAt: iso(-4),
        updatedAt: iso(-2),
      },
      {
        id: 'fc-2',
        userId: uid,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        topic: 'Diode characteristics',
        question: 'What is the thermal voltage V_T of a PN junction at room temperature (300 K)?',
        answer: 'V_T = kT / q ≈ 25.85 mV (commonly approximated as 26 mV).',
        masteryStatus: 'known',
        repetitions: 2,
        intervalDays: 3,
        nextReviewAt: iso(2),
        createdAt: iso(-4),
        updatedAt: iso(-1),
      },
      {
        id: 'fc-3',
        userId: uid,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        topic: 'Rectifier circuits',
        question: 'What is the average DC output voltage of a full-wave bridge rectifier (ideal diodes)?',
        answer: 'V_dc = (2 × V_m) / π ≈ 0.637 × V_m, with ripple frequency equal to 2 × f_in.',
        masteryStatus: 'known',
        repetitions: 1,
        intervalDays: 1,
        nextReviewAt: iso(1),
        createdAt: iso(-3),
        updatedAt: iso(-2),
      },
      {
        id: 'fc-4',
        userId: uid,
        subjectId: 'sub-physics',
        subjectName: 'Classical Mechanics',
        topic: 'Simple Harmonic Motion',
        question: 'How does the period T of an ideal mass-spring oscillator depend on amplitude A?',
        answer: 'It is independent of amplitude A: T = 2π √(m / k).',
        masteryStatus: 'new',
        repetitions: 0,
        intervalDays: 0,
        nextReviewAt: iso(0),
        createdAt: iso(-2),
        updatedAt: iso(-2),
      },
    ],
    studySessions: [
      {
        id: 'ses-1',
        userId: uid,
        subjectId: 'sub-physics',
        subjectName: 'Classical Mechanics',
        topic: 'Work-Energy Theorem',
        scheduledDate: dateOnly(-3),
        scheduledTime: '09:00',
        durationMinutes: 60,
        status: 'completed',
        source: 'manual',
        createdAt: iso(-4),
        updatedAt: iso(-3),
      },
      {
        id: 'ses-2',
        userId: uid,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        topic: 'Diode characteristics',
        scheduledDate: dateOnly(-2),
        scheduledTime: '14:00',
        durationMinutes: 75,
        status: 'completed',
        source: 'ai',
        createdAt: iso(-3),
        updatedAt: iso(-2),
      },
      {
        id: 'ses-3',
        userId: uid,
        subjectId: 'sub-physics',
        subjectName: 'Classical Mechanics',
        topic: 'Simple Harmonic Motion',
        scheduledDate: dateOnly(-1),
        scheduledTime: '10:00',
        durationMinutes: 90,
        status: 'completed',
        source: 'ai',
        createdAt: iso(-2),
        updatedAt: iso(-1),
      },
      {
        id: 'ses-4',
        userId: uid,
        subjectId: 'sub-dsa',
        subjectName: 'Data Structures & Algorithms',
        topic: 'Graph Traversal (BFS & DFS)',
        scheduledDate: dateOnly(0),
        scheduledTime: '09:30',
        durationMinutes: 45,
        status: 'completed',
        source: 'manual',
        createdAt: iso(-1),
        updatedAt: iso(0),
      },
      {
        id: 'ses-5',
        userId: uid,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        topic: 'Voltage regulation & Zener worst-case sizing',
        scheduledDate: dateOnly(0),
        scheduledTime: '16:00',
        durationMinutes: 60,
        status: 'planned',
        source: 'ai',
        notes: 'Recommended due to recent quiz scores in Voltage regulation.',
        createdAt: iso(0),
        updatedAt: iso(0),
      },
      {
        id: 'ses-6',
        userId: uid,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        topic: 'Zener Diode Dynamic Resistance Problems',
        scheduledDate: dateOnly(1),
        scheduledTime: '10:00',
        durationMinutes: 60,
        status: 'planned',
        source: 'ai',
        createdAt: iso(0),
        updatedAt: iso(0),
      },
    ],
    chatMessages: [
      {
        id: 'msg-1',
        userId: uid,
        role: 'user',
        content:
          'Why do we check minimum input voltage and maximum load current when sizing a Zener shunt regulator resistor?',
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        materialId: 'mat-diodes',
        materialTitle: 'Chapter 3: Semiconductor Diodes & Voltage Regulation',
        createdAt: iso(-1, 18),
      },
      {
        id: 'msg-2',
        userId: uid,
        role: 'assistant',
        content: `Great question—this is one of the most important checks in Zener regulator design!

### 1. Start from Kirchhoff's Current Law (KCL)
At the regulated output node, the current coming through the series resistor $R_S$ splits between the Zener diode and the load:
- **Formula:** \`I_S = I_Z + I_L\`
- Rearranging for Zener current: \`I_Z = I_S - I_L\`

### 2. Look at the Worst-Case Squeeze
For the Zener diode to stay in reverse breakdown and keep \`V_out = V_Z\`, \`I_Z\` must never drop below its minimum knee current \`I_Zmin\`.

When is \`I_Z\` smallest?
1. When \`I_S = (V_in - V_Z) / R_S\` is as **small** as possible — which happens at **minimum input voltage (\`V_in_min\`)**.
2. When \`I_L = V_Z / R_L\` is as **large** as possible — which happens at **maximum load current (\`I_L_max\`)**.

### 3. Practical Example
Suppose \`V_Z = 5 V\`, \`I_Zmin = 5 mA\`, \`V_in\` ranges from \`8 V\` to \`12 V\`, and \`I_L_max = 25 mA\`.
At \`V_in = 8 V\`, we need at least \`I_S >= 5 mA + 25 mA = 30 mA\`.
So \`R_S <= (8 V - 5 V) / 0.030 A = 100 ohms\`.

**Check your understanding:** Using that \`100 ohm\` resistor, what happens to \`I_Z\` if the input rises to \`12 V\` and the load is disconnected (\`I_L = 0\`)?`,
        subjectId: 'sub-analog',
        subjectName: 'Analog Electronic Circuits',
        materialId: 'mat-diodes',
        materialTitle: 'Chapter 3: Semiconductor Diodes & Voltage Regulation',
        createdAt: iso(-1, 18),
      },
    ],
  };
}
