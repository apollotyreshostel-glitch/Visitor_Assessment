// Official Apollo Tyres Visitor Questionnaire
// Source: Visitor Questionnaire(2).pdf — Document Reference: FR-89S-91/00/14.02.2023
// Sequential S.No. 1–10 (original blank Q3 removed; stable question IDs preserved).

export const OFFICIAL_DOCUMENT_REFERENCE = 'FR-89S-91/00/14.02.2023';

export const OFFICIAL_QUESTIONS = [
  {
    questionId: 'apollo_q1',
    order: 1,
    prompt: 'At intersections, Follow ……………………… to aware of the vehicle movements.',
    type: 'single_choice',
    options: [
      { optionId: 'q1_opt1', text: 'Look & Go' },
      { optionId: 'q1_opt2', text: 'Stop' },
      { optionId: 'q1_opt3', text: 'Go Straight' },
      { optionId: 'q1_opt4', text: 'Stop, Look & Go' }
    ],
    correctOptionIds: ['q1_opt4'], // D) Stop, Look & Go
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  },
  {
    questionId: 'apollo_q2',
    order: 2,
    prompt:
      'In case of emergency, you have to contact below Apollo Tyres AP Plant Emergency Contact Number',
    type: 'single_choice',
    options: [
      { optionId: 'q2_opt1', text: '9154705052' },
      { optionId: 'q2_opt2', text: '9154705050' },
      { optionId: 'q2_opt3', text: '9154702020' },
      { optionId: 'q2_opt4', text: '9154705053' }
    ],
    correctOptionIds: ['q2_opt2'], // B) 9154705050
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  },
  {
    questionId: 'apollo_q4',
    order: 3,
    prompt:
      'What is the minimum distance to be maintained from Material Handling Equipment / Forklift / Truck Movements?',
    type: 'single_choice',
    options: [
      { optionId: 'q4_opt1', text: '1 Feet' },
      { optionId: 'q4_opt2', text: '2 Feet' },
      { optionId: 'q4_opt3', text: '3 Feet' },
      { optionId: 'q4_opt4', text: '4 Feet' }
    ],
    correctOptionIds: ['q4_opt3'], // C) 3 Feet
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  },
  {
    questionId: 'apollo_q5',
    order: 4,
    prompt: 'Tick the Mandatory PPEs to be worn at AP Plant Shop Floor',
    type: 'multiple_choice',
    options: [
      { optionId: 'q5_opt1', text: 'Safety Shoes / Toe Caps' },
      { optionId: 'q5_opt2', text: 'Gum Boots' },
      { optionId: 'q5_opt3', text: 'Formal Shoes' },
      { optionId: 'q5_opt4', text: 'Sandals / chappals' }
    ],
    correctOptionIds: ['q5_opt1'], // A) Safety Shoes / Toe Caps only
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  },
  {
    questionId: 'apollo_q6',
    order: 5,
    prompt: 'You Can Visit AP Plant Shop Floor without anyone’s Assistance',
    type: 'single_choice',
    options: [
      { optionId: 'q6_opt1', text: 'True' },
      { optionId: 'q6_opt2', text: 'False' }
    ],
    correctOptionIds: ['q6_opt2'], // B) False
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  },
  {
    questionId: 'apollo_q7',
    order: 6,
    prompt: 'Below things are restricted to carry inside the shop floor',
    type: 'multiple_choice',
    options: [
      { optionId: 'q7_opt1', text: 'Food items, Beverages' },
      { optionId: 'q7_opt2', text: 'Explosives, Corrosive substances' }
    ],
    correctOptionIds: ['q7_opt1', 'q7_opt2'], // A and B – Both options
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  },
  {
    questionId: 'apollo_q8',
    order: 7,
    prompt: 'Mobile Phone usage & Photography is allowed inside Shop Floor',
    type: 'single_choice',
    options: [
      { optionId: 'q8_opt1', text: 'True' },
      { optionId: 'q8_opt2', text: 'False' }
    ],
    correctOptionIds: ['q8_opt2'], // B) False
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  },
  {
    questionId: 'apollo_q9',
    order: 8,
    prompt: 'You are authorized to operate or touch any machineries inside the shop floor',
    type: 'single_choice',
    options: [
      { optionId: 'q9_opt1', text: 'True' },
      { optionId: 'q9_opt2', text: 'False' }
    ],
    correctOptionIds: ['q9_opt2'], // B) False
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  },
  {
    questionId: 'apollo_q10',
    order: 9,
    prompt: 'Smoking & Tobacco Usage is strictly prohibited at Apollo Tyres AP Plant',
    type: 'single_choice',
    options: [
      { optionId: 'q10_opt1', text: 'True' },
      { optionId: 'q10_opt2', text: 'False' }
    ],
    correctOptionIds: ['q10_opt1'], // A) True
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  },
  {
    questionId: 'apollo_q11',
    order: 10,
    prompt: 'In Case of Emergency, you are expected to assemble at',
    type: 'single_choice',
    options: [
      { optionId: 'q11_opt1', text: 'Office' },
      { optionId: 'q11_opt2', text: 'Main Gate' },
      { optionId: 'q11_opt3', text: 'Shop Floor' },
      { optionId: 'q11_opt4', text: 'Emergency Assembly Point' }
    ],
    correctOptionIds: ['q11_opt4'], // D) Emergency Assembly Point
    marks: 1,
    explanation: '',
    isEnabled: true,
    isRequired: true,
    isConfigured: true
  }
];

export const OFFICIAL_HEALTH_DECLARATIONS = [
  {
    id: 'apollo_decl_1',
    text: 'I confirm that I am 18 years of age or older.',
    required: true,
    active: true
  },
  {
    id: 'apollo_decl_2',
    text: 'I am currently feeling fit and well to enter the site.',
    required: true,
    active: true
  },
  {
    id: 'apollo_decl_3',
    text: 'I am suffering from fever, cough, cold, dizziness, vomiting, or any illness that may affect my safety or the safety of others.',
    required: true,
    active: true
  },
  {
    id: 'apollo_decl_4',
    text: 'I have any medical condition that may require special assistance during my visit.',
    required: true,
    active: true
  },
  {
    id: 'apollo_decl_5',
    text: 'I have a monocular vision (vision in only one eye) or any visual impairment that may affect my ability to move safely within the plant.',
    required: true,
    active: true
  },
  {
    id: 'apollo_decl_6',
    text: 'I am under the influence of alcohol, illegal drugs, or medication that may impair my judgment or ability to work safely.',
    required: true,
    active: true
  },
  {
    id: 'apollo_decl_7',
    text: 'I will not operate any machinery, equipment, or vehicles during my visit.',
    required: true,
    active: true
  }
];

export const OFFICIAL_DECLARATION_ACKNOWLEDGEMENT =
  'I hereby declare that I understood and accepted the requirements of Apollo Tyres Ltd and abide by the rules and Regulations.';
