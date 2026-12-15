export interface QuizQuestion {
  id: string;
  subject: string;
  topic: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export const QUIZ_BANK: Record<string, QuizQuestion[]> = {
  maths: [
    {
      id: 'maths-1',
      subject: 'Maths',
      topic: 'Algebra — Quadratic Equations',
      prompt: 'What are the solutions to the quadratic equation x² - 5x + 6 = 0?',
      options: ['x = 2 and x = 3', 'x = -2 and x = -3', 'x = 1 and x = 6', 'x = -1 and x = 6'],
      correctIndex: 0,
      explanation: 'Factoring gives (x - 2)(x - 3) = 0, so x = 2 or x = 3.',
    },
    {
      id: 'maths-2',
      subject: 'Maths',
      topic: 'Algebra — Discriminant',
      prompt: 'In ax² + bx + c = 0, what does b² - 4ac < 0 tell you about the roots?',
      options: [
        'Two distinct real roots',
        'One repeated real root',
        'No real roots (complex conjugate pair)',
        'Infinite real roots',
      ],
      correctIndex: 2,
      explanation: 'A negative discriminant means taking the square root of a negative number, yielding no real solutions.',
    },
    {
      id: 'maths-3',
      subject: 'Maths',
      topic: 'Linear Functions',
      prompt: 'What is the slope of a line perpendicular to y = 2x + 7?',
      options: ['2', '-2', '1/2', '-1/2'],
      correctIndex: 3,
      explanation: 'Perpendicular lines have negative reciprocal slopes: the negative reciprocal of 2 is -1/2.',
    },
    {
      id: 'maths-4',
      subject: 'Maths',
      topic: 'Exponents & Logarithms',
      prompt: 'If 2^x = 32, what is the value of x?',
      options: ['4', '5', '6', '16'],
      correctIndex: 1,
      explanation: '2 × 2 × 2 × 2 × 2 = 32, so 2⁵ = 32 and x = 5.',
    },
    {
      id: 'maths-5',
      subject: 'Maths',
      topic: 'Geometry',
      prompt: 'What is the sum of the interior angles of a regular hexagon?',
      options: ['360°', '540°', '720°', '900°'],
      correctIndex: 2,
      explanation: 'Use (n - 2) × 180°: for n = 6 sides, (6 - 2) × 180° = 720°.',
    },
    {
      id: 'maths-6',
      subject: 'Maths',
      topic: 'Probability',
      prompt: 'When rolling a fair 6-sided die once, what is the probability of rolling a prime number?',
      options: ['1/6', '1/3', '1/2', '2/3'],
      correctIndex: 2,
      explanation: 'The prime outcomes are 2, 3, and 5 (3 out of 6 faces), which simplifies to 1/2.',
    },
  ],
  science: [
    {
      id: 'sci-1',
      subject: 'Science',
      topic: 'Chemical Reactions',
      prompt: 'Which law states that total mass stays constant before and after a chemical reaction?',
      options: [
        'Law of Conservation of Mass',
        'Law of Definite Proportions',
        'Avogadro’s Law',
        'Boyle’s Law',
      ],
      correctIndex: 0,
      explanation: 'Atoms are rearranged, never created or destroyed, so total mass of reactants equals products.',
    },
    {
      id: 'sci-2',
      subject: 'Science',
      topic: 'Chemical Reactions',
      prompt: 'What type of reaction releases heat into its surroundings, causing the temperature to rise?',
      options: ['Endothermic reaction', 'Exothermic reaction', 'Photochemical reaction', 'Reversible equilibrium'],
      correctIndex: 1,
      explanation: 'Exothermic reactions release thermal energy ("exo" = out), warming the surroundings.',
    },
    {
      id: 'sci-3',
      subject: 'Science',
      topic: 'Acids & Bases',
      prompt: 'What products are formed when a strong acid neutralizes a strong metal hydroxide base?',
      options: [
        'Hydrogen gas and oxygen',
        'A salt and water',
        'Carbon dioxide and water',
        'Pure metal and oxygen',
      ],
      correctIndex: 1,
      explanation: 'Neutralization follows Acid + Base → Salt + Water (e.g., HCl + NaOH → NaCl + H₂O).',
    },
    {
      id: 'sci-4',
      subject: 'Science',
      topic: 'Atomic Structure',
      prompt: 'Which subatomic particle determines an element’s atomic number and identity?',
      options: ['Neutron', 'Electron', 'Proton', 'Positron'],
      correctIndex: 2,
      explanation: 'The number of protons in the nucleus defines the element’s atomic number.',
    },
    {
      id: 'sci-5',
      subject: 'Science',
      topic: 'Catalysts',
      prompt: 'How does a catalyst speed up a chemical reaction?',
      options: [
        'By increasing the total mass of reactants',
        'By lowering the activation energy pathway',
        'By being permanently consumed as a product',
        'By raising the activation energy barrier',
      ],
      correctIndex: 1,
      explanation: 'A catalyst provides an alternative pathway with lower activation energy without being consumed.',
    },
    {
      id: 'sci-6',
      subject: 'Science',
      topic: 'Energy & Forces',
      prompt: 'Which energy transformation occurs inside a typical solar photovoltaic panel?',
      options: [
        'Thermal energy to kinetic energy',
        'Chemical energy to light energy',
        'Light energy to electrical energy',
        'Nuclear energy to sound energy',
      ],
      correctIndex: 2,
      explanation: 'Photovoltaic cells convert incoming photons (light energy) directly into electric current.',
    },
  ],
  english: [
    {
      id: 'eng-1',
      subject: 'English',
      topic: 'Essay Structure & Grammar',
      prompt: 'Where should a clear, debatable thesis statement normally appear in an analytical essay?',
      options: [
        'At the end of the introduction paragraph',
        'Only in the final sentence of the conclusion',
        'Inside the bibliography',
        'As the first sentence of the second body paragraph',
      ],
      correctIndex: 0,
      explanation: 'Placing the thesis at the end of the introduction sets up a roadmap for every body paragraph.',
    },
    {
      id: 'eng-2',
      subject: 'English',
      topic: 'Grammar & Punctuation',
      prompt: 'Which sentence correctly uses a semicolon?',
      options: [
        'She studied all evening; and passed the exam.',
        'She studied all evening; she felt ready for the exam.',
        'She studied; all evening for the exam.',
        'Although she studied all evening; she was nervous.',
      ],
      correctIndex: 1,
      explanation: 'A semicolon links two closely related independent clauses without a coordinating conjunction.',
    },
    {
      id: 'eng-3',
      subject: 'English',
      topic: 'Grammar — Active Voice',
      prompt: 'Which option rewrites "The experiment was designed by the students" in active voice?',
      options: [
        'The experiment had been designed by the students.',
        'By the students, the experiment was designed.',
        'The students designed the experiment.',
        'Designing the experiment was done by the students.',
      ],
      correctIndex: 2,
      explanation: 'In active voice, the subject ("The students") directly performs the verb ("designed").',
    },
    {
      id: 'eng-4',
      subject: 'English',
      topic: 'Literary Devices',
      prompt: 'Calling a tough exam "a marathon for the mind" without using "like" or "as" is an example of:',
      options: ['Simile', 'Metaphor', 'Onomatopoeia', 'Alliteration'],
      correctIndex: 1,
      explanation: 'A metaphor makes a direct comparison by stating one thing is another.',
    },
    {
      id: 'eng-5',
      subject: 'English',
      topic: 'Essay Structure',
      prompt: 'What is the primary job of a topic sentence at the start of a body paragraph?',
      options: [
        'Introduce a completely unrelated anecdote',
        'State the paragraph’s single main point tied to the thesis',
        'List every citation used in the essay',
        'Repeat the essay title word for word',
      ],
      correctIndex: 1,
      explanation: 'A strong topic sentence anchors the paragraph’s claim and links back to the central thesis.',
    },
    {
      id: 'eng-6',
      subject: 'English',
      topic: 'Grammar — Subject-Verb Agreement',
      prompt: 'Choose the grammatically correct sentence:',
      options: [
        'Neither the notes nor the textbook were on the desk.',
        'Each of the chapters have a review quiz.',
        'The list of revision topics is pinned above my desk.',
        'The team of debaters are preparing their notes.',
      ],
      correctIndex: 2,
      explanation: 'The singular subject "list" takes the singular verb "is".',
    },
  ],
  history: [
    {
      id: 'hist-1',
      subject: 'History',
      topic: 'Modern World Timelines',
      prompt: 'Which 1919 agreement officially ended World War I between Germany and the Allied Powers?',
      options: [
        'Treaty of Westphalia',
        'Treaty of Versailles',
        'Yalta Agreement',
        'Congress of Vienna',
      ],
      correctIndex: 1,
      explanation: 'Signed in June 1919, the Treaty of Versailles formally ended WWI and imposed major reparations on Germany.',
    },
    {
      id: 'hist-2',
      subject: 'History',
      topic: 'Modern World Timelines',
      prompt: 'Which event in November 1989 became the defining symbol of the Cold War’s end in Europe?',
      options: [
        'Signing of the Marshall Plan',
        'Launch of Sputnik 1',
        'The fall of the Berlin Wall',
        'Formation of the League of Nations',
      ],
      correctIndex: 2,
      explanation: 'The opening and dismantling of the Berlin Wall in 1989 paved the way for German reunification and the end of the Cold War.',
    },
    {
      id: 'hist-3',
      subject: 'History',
      topic: 'Historical Methods',
      prompt: 'Which of the following is a primary source for studying World War II?',
      options: [
        'A 2022 university textbook chapter on 1945',
        'A wartime diary written by a soldier in 1944',
        'A modern documentary summarizing D-Day',
        'An encyclopedia article written in 1998',
      ],
      correctIndex: 1,
      explanation: 'Primary sources are firsthand accounts or artifacts created during the period being studied.',
    },
    {
      id: 'hist-4',
      subject: 'History',
      topic: 'Industrial Revolution',
      prompt: 'Where did the First Industrial Revolution begin in the mid-18th century?',
      options: ['Great Britain', 'Japan', 'Brazil', 'Russia'],
      correctIndex: 0,
      explanation: 'Britain’s coal reserves, waterways, capital, and textile innovations sparked the Industrial Revolution.',
    },
    {
      id: 'hist-5',
      subject: 'History',
      topic: 'Modern World Timelines',
      prompt: 'In what year was the United Nations founded to promote international peace after WWII?',
      options: ['1918', '1939', '1945', '1955'],
      correctIndex: 2,
      explanation: 'The UN Charter was signed in June 1945 and entered into force on October 24, 1945.',
    },
    {
      id: 'hist-6',
      subject: 'History',
      topic: 'Cold War',
      prompt: 'What was the main purpose of the 1948 Marshall Plan?',
      options: [
        'Building the Panama Canal',
        'Economic aid to rebuild Western Europe after WWII',
        'Dividing colonial territories in Africa',
        'Establishing the gold standard in Asia',
      ],
      correctIndex: 1,
      explanation: 'The U.S. Marshall Plan provided over $13 billion to help reconstruct Western European economies.',
    },
  ],
  'computer science': [
    {
      id: 'cs-1',
      subject: 'Computer Science',
      topic: 'Recursion Basics',
      prompt: 'What happens if a recursive function is missing a reachable base case?',
      options: [
        'It executes in O(1) constant time',
        'It causes infinite recursion and a stack overflow error',
        'The compiler automatically returns 0',
        'It skips the recursive call completely',
      ],
      correctIndex: 1,
      explanation: 'Without a base case to stop recursive calls, the call stack fills until a stack overflow occurs.',
    },
    {
      id: 'cs-2',
      subject: 'Computer Science',
      topic: 'Algorithms & Complexity',
      prompt: 'What is the worst-case time complexity of binary search on a sorted array of n items?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n²)'],
      correctIndex: 1,
      explanation: 'Binary search halves the remaining search space on every comparison, taking O(log n) steps.',
    },
    {
      id: 'cs-3',
      subject: 'Computer Science',
      topic: 'Data Structures',
      prompt: 'Which data structure follows the LIFO (Last-In, First-Out) principle?',
      options: ['Queue', 'Stack', 'Hash Table', 'Binary Tree'],
      correctIndex: 1,
      explanation: 'A stack pushes and pops from the same top end—just like a stack of plates (LIFO).',
    },
    {
      id: 'cs-4',
      subject: 'Computer Science',
      topic: 'Recursion Basics',
      prompt: 'In recursion, what is the base case for computing factorial(n) for non-negative integers?',
      options: [
        'n === 0 (or n === 1) returns 1',
        'n === 2 returns 0',
        'n < 0 returns n * n',
        'n === 10 returns 10',
      ],
      correctIndex: 0,
      explanation: '0! = 1 and 1! = 1 stop the recursion cleanly so factorial(n) = n * factorial(n - 1) terminates.',
    },
    {
      id: 'cs-5',
      subject: 'Computer Science',
      topic: 'Data Structures',
      prompt: 'What is the average-case lookup time complexity for a well-designed hash map?',
      options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
      correctIndex: 0,
      explanation: 'Hashing maps keys directly to bucket indices, giving O(1) average lookup time.',
    },
    {
      id: 'cs-6',
      subject: 'Computer Science',
      topic: 'Boolean Logic',
      prompt: 'By De Morgan’s Law, what is !(A && B) logically equivalent to?',
      options: ['!A && !B', '!A || !B', 'A || B', 'A && !B'],
      correctIndex: 1,
      explanation: 'Negating an AND flips it to an OR of the negated operands: !(A && B) ≡ !A || !B.',
    },
  ],
  physics: [
    {
      id: 'phy-1',
      subject: 'Physics',
      topic: 'Newton’s Laws',
      prompt: 'A 4 kg block accelerates at 3 m/s². What is the net force acting on it?',
      options: ['0.75 N', '7 N', '12 N', '36 N'],
      correctIndex: 2,
      explanation: 'By Newton’s Second Law, F = m × a = 4 kg × 3 m/s² = 12 N.',
    },
    {
      id: 'phy-2',
      subject: 'Physics',
      topic: 'Electricity — Ohm’s Law',
      prompt: 'If a resistor of 6 Ω carries a current of 2 A, what is the voltage across it?',
      options: ['3 V', '4 V', '8 V', '12 V'],
      correctIndex: 3,
      explanation: 'Ohm’s Law states V = I × R = 2 A × 6 Ω = 12 V.',
    },
    {
      id: 'phy-3',
      subject: 'Physics',
      topic: 'Kinematics',
      prompt: 'What quantity is represented by the area under a velocity-time graph?',
      options: ['Acceleration', 'Displacement', 'Mass', 'Force'],
      correctIndex: 1,
      explanation: 'Velocity multiplied by time yields displacement (Δx = ∫v dt).',
    },
    {
      id: 'phy-4',
      subject: 'Physics',
      topic: 'Waves',
      prompt: 'A wave has a frequency of 5 Hz and a wavelength of 4 m. What is its wave speed?',
      options: ['1.25 m/s', '9 m/s', '20 m/s', '80 m/s'],
      correctIndex: 2,
      explanation: 'Wave speed v = f × λ = 5 Hz × 4 m = 20 m/s.',
    },
    {
      id: 'phy-5',
      subject: 'Physics',
      topic: 'Energy',
      prompt: 'When an object’s speed doubles, how does its kinetic energy change?',
      options: ['Stays the same', 'Doubles (2×)', 'Triples (3×)', 'Quadruples (4×)'],
      correctIndex: 3,
      explanation: 'Since KE = ½mv², doubling v increases v² by a factor of 4.',
    },
  ],
  biology: [
    {
      id: 'bio-1',
      subject: 'Biology',
      topic: 'Cell Biology',
      prompt: 'Which organelle is primarily responsible for producing ATP via cellular respiration?',
      options: ['Ribosome', 'Mitochondrion', 'Golgi apparatus', 'Lysosome'],
      correctIndex: 1,
      explanation: 'Mitochondria carry out aerobic respiration to generate most of the cell’s ATP.',
    },
    {
      id: 'bio-2',
      subject: 'Biology',
      topic: 'Photosynthesis',
      prompt: 'Which gas do plants absorb from the atmosphere as a carbon source during photosynthesis?',
      options: ['Oxygen (O₂)', 'Nitrogen (N₂)', 'Carbon dioxide (CO₂)', 'Methane (CH₄)'],
      correctIndex: 2,
      explanation: 'Plants fix CO₂ using light energy to synthesize glucose and release O₂.',
    },
    {
      id: 'bio-3',
      subject: 'Biology',
      topic: 'Cell Division',
      prompt: 'How many genetically identical daughter cells are produced by one round of mitosis?',
      options: ['1', '2', '4', '8'],
      correctIndex: 1,
      explanation: 'Mitosis produces 2 genetically identical diploid daughter cells for growth and repair.',
    },
    {
      id: 'bio-4',
      subject: 'Biology',
      topic: 'Genetics',
      prompt: 'In DNA base pairing, which nitrogenous base pairs with Adenine (A)?',
      options: ['Cytosine (C)', 'Guanine (G)', 'Thymine (T)', 'Uracil (U)'],
      correctIndex: 2,
      explanation: 'In double-stranded DNA, Adenine pairs with Thymine (A–T) and Cytosine pairs with Guanine (C–G).',
    },
    {
      id: 'bio-5',
      subject: 'Biology',
      topic: 'Enzymes',
      prompt: 'What happens to most enzymes if exposed to extreme heat far above their optimum temperature?',
      options: [
        'They divide faster',
        'Their active site denatures and loses function',
        'They turn into glucose',
        'Their reaction rate rises forever',
      ],
      correctIndex: 1,
      explanation: 'Excess heat breaks weak bonds holding the enzyme’s 3D shape, denaturing its active site.',
    },
  ],
};

function buildFallbackQuestions(subject: string): QuizQuestion[] {
  const cleanSubject = subject.trim() || 'your subject';
  return [
    {
      id: `fallback-${cleanSubject.toLowerCase()}-1`,
      subject: cleanSubject,
      topic: 'Active Recall Strategy',
      prompt: `What is the highest-retention way to review ${cleanSubject} before an exam?`,
      options: [
        'Closing your notes and testing yourself on key concepts from memory',
        'Highlighting every sentence in your textbook twice',
        'Rereading the same chapter passively right before sleep',
        'Copying definitions word-for-word without checking understanding',
      ],
      correctIndex: 0,
      explanation: 'Active recall forces your brain to retrieve information, building far stronger memory than passive rereading.',
    },
    {
      id: `fallback-${cleanSubject.toLowerCase()}-2`,
      subject: cleanSubject,
      topic: 'Spaced Repetition',
      prompt: `If you haven’t reviewed ${cleanSubject} for 3+ days, what works best today?`,
      options: [
        'Wait until the night before the exam and cram for 5 hours',
        'Run a focused 20–30 minute review targeting your weakest subtopic',
        'Skip the hard problems and only redo ones you already mastered',
        'Avoid testing yourself so you don’t see mistakes',
      ],
      correctIndex: 1,
      explanation: 'Short spaced-repetition sprints on weak areas interrupt the forgetting curve efficiently.',
    },
    {
      id: `fallback-${cleanSubject.toLowerCase()}-3`,
      subject: cleanSubject,
      topic: 'Feynman Technique',
      prompt: `How do you know you’ve genuinely mastered a tough ${cleanSubject} concept?`,
      options: [
        'You recognize the term when you see it in a multiple-choice list',
        'You can explain it clearly in simple words and solve an unseen problem',
        'You spent 2 hours watching a lecture video at 2× speed',
        'Your notes look neat and color-coded',
      ],
      correctIndex: 1,
      explanation: 'Explaining a concept simply without notes exposes hidden gaps and cements true mastery.',
    },
  ];
}

/**
 * Selects up to `count` quiz questions for a given subject,
 * prioritizing questions whose topic overlaps with the student's recent study topic.
 */
export function pickQuizQuestions(
  subject: string,
  preferredTopic?: string,
  count: number = 3,
): QuizQuestion[] {
  const normalized = subject.trim().toLowerCase();
  const aliasMap: Record<string, string> = {
    mathematics: 'maths',
    math: 'maths',
    cs: 'computer science',
    computing: 'computer science',
    bio: 'biology',
    phys: 'physics',
    sci: 'science',
  };

  const bankKey = QUIZ_BANK[normalized] ? normalized : aliasMap[normalized];
  const pool = bankKey ? QUIZ_BANK[bankKey] : null;

  if (!pool || pool.length === 0) {
    return buildFallbackQuestions(subject).slice(0, count);
  }

  const topicWords = (preferredTopic ?? '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  // Score by topic relevance + lightweight random tie-break so consecutive quizzes feel fresh
  const ranked = [...pool]
    .map((q) => {
      const hay = `${q.topic} ${q.prompt}`.toLowerCase();
      const matchCount = topicWords.reduce((acc, w) => (hay.includes(w) ? acc + 1 : acc), 0);
      return { q, score: matchCount * 10 + Math.random() };
    })
    .sort((a, b) => b.score - a.score)
    .map((item) => item.q);

  return ranked.slice(0, Math.min(count, ranked.length));
}
